// VS Code side of AI Usage: status bar item, webview panel, refresh loop and calibration.
import * as crypto from 'crypto';
import * as vscode from 'vscode';
import { Budget, percent, PlanId } from './aggregate';
import { AntigravitySource } from './antigravitySource';
import { claudeProjectRoots, ClaudeSource } from './claudeSource';
import { buildAntigravityViews, buildClaudeView, ideResponseCounts, ProviderView, UsageSettings, UsageView } from './model';
import { fmtDuration, fmtTokens, fmtUsd, fmtValue, renderUsageHtml } from './panelHtml';
import { PRICES_AS_OF } from './pricing';
import { homeDir, log } from '../utils';

const PLAN_LABELS: Record<PlanId, string> = {
    pro: 'Claude Pro',
    max5x: 'Claude Max 5x',
    max20x: 'Claude Max 20x',
    api: 'Claude API (pay as you go)',
    custom: 'Custom budget',
};

const KEY_SESSION_SET_AT = 'contextcleaner.aiUsage.sessionBudgetSetAt';
const KEY_WEEK_SET_AT = 'contextcleaner.aiUsage.weeklyBudgetSetAt';

function settings(state?: vscode.Memento) {
    const c = vscode.workspace.getConfiguration('contextcleaner.aiUsage');
    return {
        enabled: c.get<boolean>('enabled', true),
        showInStatusBar: c.get<boolean>('showInStatusBar', true),
        claudeConfigDir: c.get<string>('claudeConfigDir', ''),
        includeAntigravity: c.get<boolean>('includeAntigravity', true),
        refreshSeconds: Math.max(15, c.get<number>('refreshIntervalSeconds', 60)),
        usage: {
            plan: c.get<PlanId>('plan', 'pro'),
            sessionBudgetUsd: c.get<number>('sessionBudgetUsd', 0),
            weeklyBudgetUsd: c.get<number>('weeklyBudgetUsd', 0),
            weeklyResetDay: c.get<string>('weeklyResetDay', 'auto'),
            weeklyResetHour: c.get<number>('weeklyResetHour', 0),
            sessionBudgetSetAt: state?.get<number>(KEY_SESSION_SET_AT),
            weeklyBudgetSetAt: state?.get<number>(KEY_WEEK_SET_AT),
        } as UsageSettings,
    };
}

export class AiUsageController implements vscode.Disposable {
    private claude: ClaudeSource;
    private antigravity: AntigravitySource;
    private item: vscode.StatusBarItem;
    private panel: vscode.WebviewPanel | undefined;
    private timer: NodeJS.Timeout | undefined;
    private watchers: vscode.FileSystemWatcher[] = [];
    private debounce: NodeJS.Timeout | undefined;
    private refreshing: Promise<void> | undefined;
    private view: UsageView | undefined;
    private disposables: vscode.Disposable[] = [];

    constructor(private readonly context: vscode.ExtensionContext) {
        this.claude = this.createClaudeSource();
        this.antigravity = new AntigravitySource(homeDir);
        this.item = vscode.window.createStatusBarItem('contextcleaner.aiUsage', vscode.StatusBarAlignment.Right, 101);
        this.item.name = 'Context Cleaner: AI Usage';
        this.item.command = 'contextcleaner.aiUsage';

        this.disposables.push(
            this.item,
            vscode.workspace.onDidChangeConfiguration(e => {
                if (e.affectsConfiguration('contextcleaner.aiUsage')) {
                    if (e.affectsConfiguration('contextcleaner.aiUsage.claudeConfigDir')) {
                        this.claude = this.createClaudeSource();
                        this.setupWatchers();
                    }
                    this.restartTimer();
                    void this.refresh();
                }
            }),
        );
    }

    start(): void {
        this.setupWatchers();
        this.restartTimer();
        // Let the editor finish starting before reading logs.
        setTimeout(() => void this.refresh(), 3000);
    }

    private createClaudeSource(): ClaudeSource {
        const s = settings();
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        return new ClaudeSource(claudeProjectRoots(homeDir, s.claudeConfigDir, process.env.CLAUDE_CONFIG_DIR), tz);
    }

    private setupWatchers(): void {
        this.watchers.forEach(w => w.dispose());
        this.watchers = [];
        for (const root of this.claude.roots) {
            try {
                const w = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(vscode.Uri.file(root), '**/*.jsonl'));
                const onChange = () => this.scheduleRefresh();
                w.onDidChange(onChange);
                w.onDidCreate(onChange);
                this.watchers.push(w);
            } catch {
                // Watching folders outside the workspace is best effort; the timer still refreshes.
            }
        }
    }

    private restartTimer(): void {
        if (this.timer) { clearInterval(this.timer); }
        const s = settings();
        if (!s.enabled) {
            this.item.hide();
            return;
        }
        this.timer = setInterval(() => void this.refresh(), s.refreshSeconds * 1000);
    }

    private scheduleRefresh(): void {
        if (this.debounce) { clearTimeout(this.debounce); }
        this.debounce = setTimeout(() => void this.refresh(), 2000);
    }

    async refresh(): Promise<void> {
        if (this.refreshing) { return this.refreshing; }
        this.refreshing = this.doRefresh().finally(() => { this.refreshing = undefined; });
        return this.refreshing;
    }

    private async doRefresh(): Promise<void> {
        const s = settings(this.context.globalState);
        if (!s.enabled) {
            this.item.hide();
            return;
        }
        try {
            const now = Date.now();
            await this.claude.refresh(now);
            if (s.includeAntigravity) { await this.antigravity.refresh(now); }
            const providers: ProviderView[] = [];
            if (this.claude.records().length > 0 || this.claude.limitEvents().length > 0) {
                providers.push(buildClaudeView({ records: this.claude.records(), events: this.claude.limitEvents() }, s.usage, now));
            }
            let ide: UsageView['antigravityIde'];
            if (s.includeAntigravity) {
                providers.push(...buildAntigravityViews({ records: this.antigravity.records(), events: this.antigravity.limitEvents() }, now));
                ide = ideResponseCounts(this.antigravity.ideResponseTimes(), now);
            }
            this.view = { generatedAt: now, providers, antigravityIde: ide };
            this.updateStatusBar(s.showInStatusBar);
            this.renderPanel();
        } catch (err) {
            log(`[AI Usage] Refresh failed: ${err instanceof Error ? err.message : String(err)}`);
        }
    }

    private updateStatusBar(show: boolean): void {
        const view = this.view;
        if (!show || !view || view.providers.length === 0) {
            this.item.hide();
            return;
        }
        const now = view.generatedAt;
        const parts: string[] = [];
        let worst = 0;
        for (const p of view.providers) {
            const sessionValue = p.summary.session?.totals.value ?? 0;
            const sp = percent(sessionValue, p.sessionBudget.value);
            const wp = p.weekBudget ? percent(p.summary.week.totals.value, p.weekBudget.value) : undefined;
            worst = Math.max(worst, sp ?? 0, wp ?? 0);
            const short = p.id === 'claude' ? 'Claude' : p.id === 'antigravity-gemini' ? 'Gemini' : 'AG 3P';
            if (p.activeLimit?.resetAt && p.activeLimit.resetAt > now) {
                parts.push(`${short} limit, ${fmtDuration(p.activeLimit.resetAt - now)}`);
                worst = Math.max(worst, 100);
            } else if (sp !== undefined) {
                parts.push(`${short} 5h ${sp}%${wp !== undefined ? ` wk ${wp}%` : ''}`);
            } else if (p.id === 'claude') {
                parts.push(`${short} ${fmtUsd(p.summary.today.value)} today`);
            }
        }
        if (parts.length === 0) {
            this.item.hide();
            return;
        }
        this.item.text = `$(pulse) ${parts.slice(0, 2).join(' | ')}`;
        this.item.backgroundColor = worst >= 95
            ? new vscode.ThemeColor('statusBarItem.errorBackground')
            : worst >= 80 ? new vscode.ThemeColor('statusBarItem.warningBackground') : undefined;
        this.item.tooltip = this.tooltip(view);
        this.item.show();
    }

    private tooltip(view: UsageView): vscode.MarkdownString {
        const md = new vscode.MarkdownString(undefined, true);
        md.appendMarkdown('**AI Usage** (from local logs)\n\n');
        const describe = (b: Budget | undefined) => b?.source === 'limit-event' ? 'learned from your last limit'
            : b?.source === 'manual' ? 'your budget' : b?.source === 'plan-estimate' ? 'plan estimate' : 'no quota known yet';
        for (const p of view.providers) {
            const s = p.summary;
            md.appendMarkdown(`**${p.title}**\n\n`);
            if (p.activeLimit?.resetAt) {
                md.appendMarkdown(`- Limit reached. Resets in ${fmtDuration(p.activeLimit.resetAt - view.generatedAt)}\n`);
            }
            if (s.session) {
                const sp = percent(s.session.totals.value, p.sessionBudget.value);
                md.appendMarkdown(`- 5-hour window: ${fmtValue(s.session.totals.value, p.metric)}${sp !== undefined ? ` (${sp}%, ${describe(p.sessionBudget)})` : ''}, resets in ${fmtDuration(s.session.end - view.generatedAt)}\n`);
            }
            if (p.weekBudget) {
                const wp = percent(s.week.totals.value, p.weekBudget.value);
                md.appendMarkdown(`- This week: ${fmtValue(s.week.totals.value, p.metric)}${wp !== undefined ? ` (${wp}%, ${describe(p.weekBudget)})` : ''}\n`);
            }
            md.appendMarkdown(`- Today: ${fmtValue(s.today.value, p.metric)}, ${fmtTokens(s.today.input + s.today.output + s.today.cacheRead + s.today.cacheWrite5m + s.today.cacheWrite1h)} tokens\n\n`);
        }
        md.appendMarkdown('Click for details.');
        return md;
    }

    show(): void {
        if (this.panel) {
            this.panel.reveal();
        } else {
            this.panel = vscode.window.createWebviewPanel('contextcleaner.aiUsage', 'AI Usage', vscode.ViewColumn.Active, {
                enableScripts: true,
                localResourceRoots: [],
            });
            this.panel.onDidDispose(() => { this.panel = undefined; }, undefined, this.disposables);
            this.panel.webview.onDidReceiveMessage(async (msg: { command?: string }) => {
                if (msg.command === 'refresh') { await this.refresh(); }
                if (msg.command === 'calibrate') { await this.calibrate(); }
                if (msg.command === 'settings') { await vscode.commands.executeCommand('workbench.action.openSettings', 'contextcleaner.aiUsage'); }
            }, undefined, this.disposables);
        }
        this.renderPanel();
        void this.refresh();
    }

    private renderPanel(): void {
        if (!this.panel) { return; }
        const s = settings();
        const nonce = crypto.randomBytes(16).toString('base64');
        this.panel.webview.html = renderUsageHtml(this.view ?? { generatedAt: Date.now(), providers: [] }, {
            nonce,
            cspSource: this.panel.webview.cspSource,
            pricesAsOf: PRICES_AS_OF,
            planLabel: PLAN_LABELS[s.usage.plan] ?? s.usage.plan,
            claudeRoots: this.claude.roots,
            hasClaudeLogs: this.claude.hasLogs(),
        });
    }

    /** Sets the Claude budget to the current usage, for when Claude reports a limit that was not logged. */
    async calibrate(): Promise<void> {
        await this.refresh();
        const claude = this.view?.providers.find(p => p.id === 'claude');
        if (!claude) {
            vscode.window.showWarningMessage('No Claude Code usage found to calibrate from.');
            return;
        }
        const session = claude.summary.session?.totals.value ?? 0;
        const week = claude.summary.week.totals.value;
        const pick = await vscode.window.showQuickPick([
            { label: '5-hour limit', description: `Set the 5-hour budget to ${fmtUsd(session)}`, key: 'session' as const },
            { label: 'Weekly limit', description: `Set the weekly budget to ${fmtUsd(week)}`, key: 'week' as const },
            { label: 'Clear my budgets', description: 'Go back to learned limits and plan estimates', key: 'clear' as const },
        ], { placeHolder: 'Which limit did Claude report? Limits logged by Claude Code are learned automatically.' });
        if (!pick) { return; }
        const cfg = vscode.workspace.getConfiguration('contextcleaner.aiUsage');
        if (pick.key === 'clear') {
            await cfg.update('sessionBudgetUsd', 0, vscode.ConfigurationTarget.Global);
            await cfg.update('weeklyBudgetUsd', 0, vscode.ConfigurationTarget.Global);
            await this.context.globalState.update(KEY_SESSION_SET_AT, undefined);
            await this.context.globalState.update(KEY_WEEK_SET_AT, undefined);
        } else {
            const value = Math.round((pick.key === 'session' ? session : week) * 100) / 100;
            if (value <= 0) {
                vscode.window.showWarningMessage('There is no usage in that window yet, so there is nothing to calibrate from.');
                return;
            }
            await cfg.update(pick.key === 'session' ? 'sessionBudgetUsd' : 'weeklyBudgetUsd', value, vscode.ConfigurationTarget.Global);
            await this.context.globalState.update(pick.key === 'session' ? KEY_SESSION_SET_AT : KEY_WEEK_SET_AT, Date.now());
            vscode.window.showInformationMessage(`AI Usage: ${pick.label} budget set to ${fmtUsd(value)}.`);
        }
        await this.refresh();
    }

    dispose(): void {
        if (this.timer) { clearInterval(this.timer); }
        if (this.debounce) { clearTimeout(this.debounce); }
        this.watchers.forEach(w => w.dispose());
        this.panel?.dispose();
        this.disposables.forEach(d => d.dispose());
    }
}
