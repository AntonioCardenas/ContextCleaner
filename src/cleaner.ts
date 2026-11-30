import * as path from 'path';
import * as vscode from 'vscode';
import { formatBytes } from './core/env';
import { Entry, listRemovableEntries, removeEntries } from './core/fsops';
import { findInstalledIdes, isDir } from './core/ides';
import { SafetyGuard } from './core/safety';
import { buildTargets, cleanerAllowedBases, ScannedTarget, scanTargets, Scope } from './core/targets';
import { recordClean } from './growth';
import { BACK_LABEL, getCurrentIde, getHostEnv, log, outputChannel, shortPath } from './utils';

interface TargetPick extends vscode.QuickPickItem {
    scanned?: ScannedTarget;
}

const RISK_TEXT: Record<string, string> = {
    low: 'Recreated automatically',
    medium: 'Recreated automatically, with a one-time slowdown',
    high: 'Downloads again when next needed',
};

/** Scan, let the user choose, confirm, then delete. Replaces the old Dry Run / Clean split. */
export async function runCleaner(context: vscode.ExtensionContext, scope: Scope): Promise<void> {
    const env = getHostEnv();
    const current = getCurrentIde(context);
    const tempMinAgeDays = Math.max(1, vscode.workspace.getConfiguration('contextcleaner.clean').get<number>('tempFileMinAgeDays', 2));
    const targets = buildTargets({ env, scope, current, tempMinAgeDays });
    const guard = new SafetyGuard(env, { allowedBases: cleanerAllowedBases(env, current) });
    const scopeName = scope === 'current' ? current.name : 'all IDEs and tools';

    log(`Scanning ${scopeName}...`);
    const scanned = await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: `Context Cleaner: scanning ${scopeName}`,
        cancellable: false,
    }, progress => scanTargets(targets, guard, t => progress.report({ message: `${t.group}: ${t.label}` })));

    for (const s of scanned) {
        log(`[SCAN] ${s.target.group} / ${s.target.label}: ${formatBytes(s.size)} in ${s.entries.length} items`);
        for (const dir of s.target.dirs.filter(isDir)) { log(`       ${shortPath(dir)}`); }
    }

    if (scanned.length === 0) {
        vscode.window.showInformationMessage(`Context Cleaner: nothing to clean for ${scopeName}. The caches are already empty.`);
        return;
    }

    const items: TargetPick[] = [];
    let lastGroup = '';
    for (const s of scanned) {
        if (s.target.group !== lastGroup) {
            items.push({ label: s.target.group, kind: vscode.QuickPickItemKind.Separator });
            lastGroup = s.target.group;
        }
        items.push({
            label: s.target.label,
            description: formatBytes(s.size),
            detail: [RISK_TEXT[s.target.risk], s.target.note].filter(Boolean).join('. '),
            picked: s.target.defaultChecked,
            scanned: s,
        });
    }
    const total = scanned.reduce((a, s) => a + s.size, 0);
    const picked = await vscode.window.showQuickPick(items, {
        canPickMany: true,
        title: `Context Cleaner: ${formatBytes(total)} found in ${scopeName}`,
        placeHolder: 'Checked items will be deleted. Settings, extensions, chat history and credentials are never touched.',
        ignoreFocusOut: true,
        matchOnDetail: true,
    });
    if (!picked || picked.length === 0) { return; }

    const chosen = picked.map(p => p.scanned!).filter(Boolean);
    const chosenSize = chosen.reduce((a, s) => a + s.size, 0);
    const restartNote = scope === 'current' || chosen.some(s => s.target.group === current.name)
        ? `\n\nRestart ${current.name} afterwards so it rebuilds its caches cleanly.` : '';
    const confirm = await vscode.window.showWarningMessage(
        `Delete ${formatBytes(chosenSize)} from ${chosen.length} ${chosen.length === 1 ? 'location' : 'locations'}?`,
        { modal: true, detail: `${chosen.map(s => `${s.target.group}: ${s.target.label} (${formatBytes(s.size)})`).join('\n')}${restartNote}` },
        'Delete',
    );
    if (confirm !== 'Delete') { return; }

    const result = await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: 'Context Cleaner: cleaning',
        cancellable: false,
    }, async progress => {
        let freed = 0;
        let removed = 0;
        let failed = 0;
        for (const s of chosen) {
            progress.report({ message: `${s.target.group}: ${s.target.label}` });
            const r = await removeEntries(s.entries, guard, log);
            freed += r.freedBytes;
            removed += r.removed;
            failed += r.failed.length;
            log(`[CLEANED] ${s.target.group} / ${s.target.label}: freed ${formatBytes(r.freedBytes)}, ${r.removed} removed, ${r.failed.length} skipped`);
        }
        return { freed, removed, failed };
    });

    log(`Done. Freed ${formatBytes(result.freed)}. ${result.failed} items skipped.`);
    const skipped = result.failed > 0 ? ` ${result.failed} items were in use and were skipped.` : '';
    const action = await vscode.window.showInformationMessage(`Context Cleaner: freed ${formatBytes(result.freed)}.${skipped}`, 'Show Log');
    if (action === 'Show Log') { outputChannel.show(); }
    await recordClean(context, result.freed);
}

/** Resets workspace storage (extension state, chat sessions, AI memory) for one or all workspaces. */
export async function runClearContext(context: vscode.ExtensionContext): Promise<void> {
    const choice = await vscode.window.showQuickPick([
        { label: 'Current workspace', description: 'Reset extension and AI state for this project', key: 'current' as const },
        { label: 'All workspaces', description: 'Reset extension and AI state for every project, in every installed editor', key: 'all' as const },
        { label: BACK_LABEL, description: 'Return to the main menu', key: 'back' as const },
    ], { placeHolder: 'Clear workspace context (your code is never touched)', ignoreFocusOut: true });
    if (!choice) { return; }
    if (choice.key === 'back') {
        await vscode.commands.executeCommand('contextcleaner.mainMenu');
        return;
    }

    const env = getHostEnv();
    const groups: { label: string; storageDir: string; entries: Entry[] }[] = [];

    if (choice.key === 'current') {
        if (!context.storageUri) {
            vscode.window.showErrorMessage('Open a folder or workspace first. There is no workspace context to clear.');
            return;
        }
        const workspaceDir = path.dirname(context.storageUri.fsPath);
        if (path.basename(path.dirname(workspaceDir)) !== 'workspaceStorage') {
            log(`[ERROR] Unexpected workspace storage path: ${workspaceDir}`);
            vscode.window.showErrorMessage('Could not safely locate this workspace\'s storage folder.');
            return;
        }
        const guard = new SafetyGuard(env, { allowedBases: [workspaceDir] });
        groups.push({ label: 'This workspace', storageDir: workspaceDir, entries: await listRemovableEntries(workspaceDir, guard) });
    } else {
        const current = getCurrentIde(context);
        const dataDirs = new Map<string, string>();
        for (const i of findInstalledIdes(env)) { dataDirs.set(i.userDataDir, i.def.name); }
        if (current.userDataDir) { dataDirs.set(current.userDataDir, current.name); }
        for (const [dir, name] of dataDirs) {
            const storageDir = path.join(dir, 'User', 'workspaceStorage');
            if (!isDir(storageDir)) { continue; }
            const guard = new SafetyGuard(env, { allowedBases: [storageDir] });
            const entries = await listRemovableEntries(storageDir, guard);
            if (entries.length) { groups.push({ label: name, storageDir, entries }); }
        }
    }

    const nonEmpty = groups.filter(g => g.entries.length > 0);
    if (nonEmpty.length === 0) {
        vscode.window.showInformationMessage('Context Cleaner: there is no workspace context to clear.');
        return;
    }

    let selected = nonEmpty;
    if (choice.key === 'all') {
        const picks = await vscode.window.showQuickPick(nonEmpty.map(g => ({
            label: g.label,
            description: `${formatBytes(g.entries.reduce((a, e) => a + e.size, 0))} in ${g.entries.length} workspaces`,
            detail: shortPath(g.storageDir),
            picked: true,
            group: g,
        })), { canPickMany: true, placeHolder: 'Choose which editors to reset', ignoreFocusOut: true });
        if (!picks || picks.length === 0) { return; }
        selected = picks.map(p => p.group);
    }

    const size = selected.reduce((a, g) => a + g.entries.reduce((b, e) => b + e.size, 0), 0);
    const confirm = await vscode.window.showWarningMessage(
        `Clear ${formatBytes(size)} of workspace context?`,
        {
            modal: true,
            detail: 'This removes saved editor state for the selected workspaces: open tabs, extension data, AI chat sessions and agent memory. '
                + 'Your code and global settings are not touched. This cannot be undone.',
        },
        'Clear Context',
    );
    if (confirm !== 'Clear Context') { return; }

    let freed = 0;
    for (const g of selected) {
        const guard = new SafetyGuard(env, { allowedBases: [g.storageDir] });
        const r = await removeEntries(g.entries, guard, log);
        freed += r.freedBytes;
        log(`[CONTEXT] ${g.label}: freed ${formatBytes(r.freedBytes)}, ${r.failed.length} skipped`);
    }
    await recordClean(context, freed);
    const reload = await vscode.window.showInformationMessage(
        `Context Cleaner: workspace context cleared (${formatBytes(freed)}). Reload the window to start fresh.`,
        'Reload Window',
    );
    if (reload === 'Reload Window') { await vscode.commands.executeCommand('workbench.action.reloadWindow'); }
}
