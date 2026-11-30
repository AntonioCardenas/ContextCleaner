// HTML for the AI Usage webview. Pure function so it can be rendered outside
// VS Code (tests, screenshots). No external resources, no emojis.
import { Budget, Metric, percent, Totals, totalTokens } from './aggregate';
import { ProviderView, UsageView } from './model';

export interface PanelOptions {
    nonce: string;
    cspSource: string;
    pricesAsOf: string;
    planLabel: string;
    claudeRoots: string[];
    hasClaudeLogs: boolean;
}

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export function fmtTokens(n: number): string {
    if (n >= 1e9) { return `${(n / 1e9).toFixed(2)}B`; }
    if (n >= 1e6) { return `${(n / 1e6).toFixed(1)}M`; }
    if (n >= 1e3) { return `${(n / 1e3).toFixed(1)}K`; }
    return String(Math.round(n));
}

export function fmtUsd(n: number): string {
    return n >= 100 ? `$${n.toFixed(0)}` : `$${n.toFixed(2)}`;
}

export function fmtDuration(ms: number): string {
    const mins = Math.max(0, Math.round(ms / 60000));
    const d = Math.floor(mins / 1440);
    const h = Math.floor((mins % 1440) / 60);
    const m = mins % 60;
    if (d > 0) { return `${d}d ${h}h`; }
    if (h > 0) { return `${h}h ${m}m`; }
    return `${m}m`;
}

function fmtWhen(ts: number): string {
    return new Date(ts).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function fmtTime(ts: number): string {
    return new Date(ts).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function fmtValue(v: number, metric: Metric): string {
    return metric === 'cost' ? fmtUsd(v) : `${fmtTokens(v)} tokens`;
}

export function budgetBadge(b: Budget | undefined): string {
    switch (b?.source) {
        case 'limit-event': return `learned from your limit on ${new Date(b.learnedAt!).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
        case 'manual': return 'your budget';
        case 'plan-estimate': return 'plan estimate';
        default: return '';
    }
}

function meter(title: string, value: number, metric: Metric, budget: Budget | undefined, windowText: string, emptyText?: string): string {
    const pct = percent(value, budget?.value);
    const level = pct === undefined ? '' : pct >= 95 ? 'crit' : pct >= 80 ? 'warn' : '';
    const width = pct === undefined ? 0 : Math.min(100, pct);
    const badgeText = budgetBadge(budget);
    const badge = badgeText ? `<span class="badge ${budget?.source === 'plan-estimate' ? 'weak' : ''}">${esc(badgeText)}</span>` : '';
    const main = emptyText
        ? `<div class="big muted">${esc(emptyText)}</div>`
        : `<div class="big">${pct === undefined ? fmtValue(value, metric) : `${pct}%`}</div>`;
    const sub = emptyText ? '' : pct === undefined
        ? `<div class="muted">${metric === 'cost' ? 'API-equivalent cost' : 'Input plus output tokens'}${metric === 'tokens' ? '. A percentage appears after the first time this quota is reached.' : ''}</div>`
        : `<div class="muted">${fmtValue(value, metric)} of ${fmtValue(budget!.value!, metric)}</div>`;
    return `
    <section class="card">
      <div class="card-head"><h3>${esc(title)}</h3>${badge}</div>
      ${main}
      ${pct === undefined ? '' : `<div class="bar"><div class="fill ${level}" style="width:${width}%"></div></div>`}
      ${sub}
      <div class="muted small">${esc(windowText)}</div>
      ${budget?.ignoredManual ? `<div class="muted small">Your budget setting of ${fmtValue(budget.ignoredManual, metric)} is older than this limit, so it is not used.</div>` : ''}
    </section>`;
}

function totalsRow(label: string, t: Totals, metric: Metric, note = ''): string {
    return `<tr>
      <td>${esc(label)}${note ? ` <span class="muted small">${esc(note)}</span>` : ''}</td>
      <td class="num">${t.requests}</td>
      <td class="num">${fmtTokens(t.input)}</td>
      <td class="num">${fmtTokens(t.output)}</td>
      ${metric === 'cost' ? `<td class="num">${fmtTokens(t.cacheWrite5m + t.cacheWrite1h)}</td>` : ''}
      <td class="num">${fmtTokens(t.cacheRead)}</td>
      ${metric === 'cost' ? `<td class="num">${fmtUsd(t.cost)}</td>` : ''}
    </tr>`;
}

function tableHead(metric: Metric): string {
    return `<thead><tr><th></th><th class="num">Requests</th><th class="num">Input</th><th class="num">Output</th>${metric === 'cost' ? '<th class="num">Cache write</th>' : ''}<th class="num">Cache read</th>${metric === 'cost' ? '<th class="num">Cost</th>' : ''}</tr></thead>`;
}

function providerSection(p: ProviderView, now: number): string {
    const s = p.summary;
    const cols = p.metric === 'cost' ? 7 : 5;
    const limitBanner = p.activeLimit
        ? `<div class="banner">Limit reached ${esc(fmtWhen(p.activeLimit.ts))}. ${p.activeLimit.resetAt ? `Resets at ${esc(fmtTime(p.activeLimit.resetAt))} (in ${fmtDuration(p.activeLimit.resetAt - now)}), as reported by the tool.` : ''}</div>`
        : '';

    const sessionText = s.session
        ? `Window ${fmtTime(s.session.start)} to ${fmtTime(s.session.end)}, resets in ${fmtDuration(s.session.end - now)}${p.sessionExact ? ' (exact, reported by the tool)' : ' (estimated from your first request)'}`
        : 'A new 5-hour window starts with your next request';
    const sessionCard = s.session
        ? meter('Current 5-hour window', s.session.totals.value, p.metric, p.sessionBudget, sessionText)
        : meter('Current 5-hour window', 0, p.metric, p.sessionBudget, sessionText, 'No active window');

    const weekCard = p.weekBudget
        ? meter('This week', s.week.totals.value, p.metric, p.weekBudget, `Resets ${p.weekResetLabel ?? fmtWhen(s.week.end)}, in ${fmtDuration(s.week.end - now)}`)
        : '';

    const todayCard = `
      <section class="card">
        <div class="card-head"><h3>Today</h3></div>
        <div class="big">${fmtValue(s.today.value, p.metric)}</div>
        <div class="muted">${fmtTokens(totalTokens(s.today))} tokens in ${s.today.requests} requests</div>
        ${s.lastActivity ? `<div class="muted small">Last activity ${esc(fmtWhen(s.lastActivity))}</div>` : ''}
      </section>`;

    const maxValue = Math.max(...s.days.map(d => d.value), 0.0001);
    const bars = s.days.map(d => {
        const h = Math.max(2, Math.round((d.value / maxValue) * 100));
        return `<div class="col" title="${esc(d.date)}: ${esc(fmtValue(d.value, p.metric))}, ${fmtTokens(d.tokens)} tokens total">
          <div class="colbar" style="height:${d.value > 0 ? h : 0}%"></div><div class="collabel">${d.date.slice(8)}</div></div>`;
    }).join('');

    const modelRows = s.byModel.map(m => totalsRow(m.model, m.totals, p.metric, m.approximate ? 'approx. price' : '')).join('');
    const projectRows = p.metric === 'cost' ? s.byProject.slice(0, 8).map(r => totalsRow(r.project, r.totals, p.metric)).join('') : '';
    const empty = `<tr><td colspan="${cols}" class="muted">No requests this week</td></tr>`;

    return `
    <h2>${esc(p.title)}</h2>
    ${limitBanner}
    <div class="grid">${sessionCard}${weekCard}${todayCard}</div>
    <section class="card">
      <div class="card-head"><h3>Last 14 days</h3><span class="muted small">${p.metric === 'cost' ? 'API-equivalent cost per day' : 'Input plus output tokens per day'}</span></div>
      <div class="chart">${bars}</div>
    </section>
    <section class="card">
      <div class="card-head"><h3>This week by model</h3></div>
      <table>${tableHead(p.metric)}<tbody>${modelRows || empty}</tbody></table>
    </section>
    ${p.metric === 'cost' ? `<section class="card">
      <div class="card-head"><h3>This week by project</h3></div>
      <table>${tableHead(p.metric)}<tbody>${projectRows || empty}</tbody></table>
    </section>` : ''}`;
}

export function renderUsageHtml(view: UsageView, opts: PanelOptions): string {
    const csp = `default-src 'none'; style-src ${opts.cspSource} 'nonce-${opts.nonce}'; script-src 'nonce-${opts.nonce}';`;
    const now = view.generatedAt;
    const sections = view.providers.map(p => providerSection(p, now)).join('');

    const ide = view.antigravityIde && (view.antigravityIde.last7Days > 0)
        ? `<section class="card note">
            <div class="card-head"><h3>Antigravity IDE</h3></div>
            <div>${view.antigravityIde.today} model responses today, ${view.antigravityIde.last7Days} in the last 7 days.</div>
            <div class="muted small">The Antigravity IDE does not store token counts on disk, so IDE requests are counted but not included in the token totals above.</div>
          </section>`
        : '';

    const empty = view.providers.length === 0
        ? `<section class="card">
            <h3>No AI usage found yet</h3>
            <p class="muted">Context Cleaner reads Claude Code logs in ${opts.claudeRoots.map(r => `<code>${esc(r)}</code>`).join(' or ')}
            and Antigravity data in <code>~/.gemini</code>. ${opts.hasClaudeLogs ? 'There were no requests in the last 35 days.' : ''}
            If Claude Code keeps its data somewhere else, set <code>contextcleaner.aiUsage.claudeConfigDir</code>.</p>
          </section>`
        : '';

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>AI Usage</title>
<style nonce="${opts.nonce}">
  :root { color-scheme: light dark; }
  body { font-family: var(--vscode-font-family); font-size: var(--vscode-font-size); color: var(--vscode-foreground); background: var(--vscode-editor-background); margin: 0; padding: 20px 24px 32px; max-width: 1100px; }
  header { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 8px; }
  h1 { font-size: 1.4em; font-weight: 600; margin: 0; }
  h2 { font-size: 1.1em; font-weight: 600; margin: 24px 0 10px; }
  h3 { font-size: 0.95em; font-weight: 600; margin: 0; }
  .actions { display: flex; gap: 8px; flex-wrap: wrap; }
  button { font: inherit; color: var(--vscode-button-secondaryForeground); background: var(--vscode-button-secondaryBackground); border: none; padding: 4px 12px; border-radius: 2px; cursor: pointer; }
  button.primary { color: var(--vscode-button-foreground); background: var(--vscode-button-background); }
  button:hover { filter: brightness(1.1); }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 12px; }
  .card { background: var(--vscode-sideBar-background, var(--vscode-editorWidget-background)); border: 1px solid var(--vscode-widget-border, var(--vscode-panel-border)); border-radius: 6px; padding: 14px 16px; margin-bottom: 12px; overflow-x: auto; }
  .grid .card { margin-bottom: 0; }
  .card-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
  .banner { border-left: 3px solid var(--vscode-editorWarning-foreground); background: var(--vscode-inputValidation-warningBackground, transparent); padding: 8px 12px; margin-bottom: 12px; border-radius: 2px; }
  .big { font-size: 1.9em; font-weight: 600; line-height: 1.2; }
  .muted { color: var(--vscode-descriptionForeground); }
  .small { font-size: 0.9em; margin-top: 4px; }
  .badge { font-size: 0.8em; padding: 1px 6px; border-radius: 8px; color: var(--vscode-badge-foreground); background: var(--vscode-badge-background); white-space: nowrap; }
  .badge.weak { color: var(--vscode-descriptionForeground); background: transparent; border: 1px solid var(--vscode-widget-border, rgba(128,128,128,0.4)); }
  .bar { height: 6px; border-radius: 3px; background: var(--vscode-editorWidget-border, rgba(128,128,128,0.25)); margin: 10px 0 8px; overflow: hidden; }
  .fill { height: 100%; background: var(--vscode-progressBar-background); }
  .fill.warn { background: var(--vscode-editorWarning-foreground); }
  .fill.crit { background: var(--vscode-errorForeground); }
  .chart { display: flex; align-items: flex-end; gap: 6px; height: 140px; padding-top: 8px; }
  .col { flex: 1; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; height: 100%; min-width: 0; }
  .colbar { width: 100%; max-width: 28px; background: var(--vscode-charts-blue, var(--vscode-progressBar-background)); border-radius: 3px 3px 0 0; }
  .collabel { font-size: 0.8em; color: var(--vscode-descriptionForeground); margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
  th, td { text-align: left; padding: 5px 8px; border-bottom: 1px solid var(--vscode-widget-border, rgba(128,128,128,0.2)); white-space: nowrap; }
  th { font-weight: 600; color: var(--vscode-descriptionForeground); }
  td:first-child { white-space: normal; word-break: break-all; }
  .num { text-align: right; }
  code { font-family: var(--vscode-editor-font-family); }
  footer { color: var(--vscode-descriptionForeground); font-size: 0.9em; line-height: 1.5; margin-top: 16px; }
</style>
</head>
<body>
<header>
  <div>
    <h1>AI Usage</h1>
    <div class="muted">${esc(opts.planLabel)}. Updated ${esc(fmtTime(now))}</div>
  </div>
  <div class="actions">
    <button class="primary" data-cmd="refresh">Refresh</button>
    <button data-cmd="calibrate">I just hit my Claude limit</button>
    <button data-cmd="settings">Settings</button>
  </div>
</header>
${empty}${sections}${ide}
<footer>
  Everything here is read from local files and nothing leaves your machine. Token counts are exact copies of what each tool logged.
  Claude Code costs use Claude API list prices as of ${esc(opts.pricesAsOf)}; subscriptions are not billed per token, so percentages compare API-equivalent usage with your quota.
  Quotas are learned automatically each time a tool reports that a limit was reached. Until then, Claude Code uses a plan estimate and Antigravity shows token totals only.
</footer>
<script nonce="${opts.nonce}">
  const vscode = acquireVsCodeApi();
  document.querySelectorAll('button[data-cmd]').forEach(b => b.addEventListener('click', () => vscode.postMessage({ command: b.dataset.cmd })));
</script>
</body>
</html>`;
}
