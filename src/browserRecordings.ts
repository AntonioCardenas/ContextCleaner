import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { formatBytes } from './core/env';
import { Entry, listRemovableEntries, removeEntries } from './core/fsops';
import { isDir } from './core/ides';
import { SafetyGuard } from './core/safety';
import { recordClean } from './growth';
import { localDateKey } from './aiUsage/aggregate';
import { BACK_LABEL, getHostEnv, homeDir, log, shortPath } from './utils';

/** Antigravity has stored browser recordings in both of these places across versions. */
export const RECORDING_DIRS = [
    path.join(homeDir, '.gemini', 'antigravity-ide', 'browser_recordings'),
    path.join(homeDir, '.gemini', 'antigravity', 'browser_recordings'),
];
const KEY_SCHEDULE = 'contextcleaner.browserRecordingSchedule'; // 'daily' | 'weekly' | 'off'
const KEY_LAST_RUN = 'contextcleaner.lastBrowserRecordingClean';

async function collect(keepToday: boolean): Promise<{ entries: Entry[]; guard: SafetyGuard }> {
    const dirs = RECORDING_DIRS.filter(isDir);
    const guard = new SafetyGuard(getHostEnv(), { allowedBases: dirs });
    const entries: Entry[] = [];
    const today = localDateKey(Date.now());
    for (const dir of dirs) {
        for (const e of await listRemovableEntries(dir, guard)) {
            if (keepToday) {
                const stat = await fs.promises.stat(e.path).catch(() => undefined);
                if (stat && localDateKey(stat.mtimeMs) === today) { continue; }
            }
            entries.push(e);
        }
    }
    return { entries, guard };
}

async function deleteRecordings(context: vscode.ExtensionContext, keepToday: boolean, quiet: boolean): Promise<void> {
    const { entries, guard } = await collect(keepToday);
    if (entries.length === 0) {
        if (!quiet) {
            const where = RECORDING_DIRS.map(shortPath).join(' or ');
            vscode.window.showInformationMessage(keepToday ? 'No recordings older than today.' : `No recordings found in ${where}.`);
        }
        return;
    }
    const size = entries.reduce((a, e) => a + e.size, 0);
    if (!quiet) {
        const confirm = await vscode.window.showWarningMessage(
            `Delete ${entries.length} browser recordings (${formatBytes(size)})?`,
            { modal: true, detail: keepToday ? 'Recordings from today are kept.' : 'All recordings are deleted.' },
            'Delete',
        );
        if (confirm !== 'Delete') { return; }
    }
    const r = await removeEntries(entries, guard, log);
    log(`[RECORDINGS] Removed ${r.removed}, freed ${formatBytes(r.freedBytes)}${quiet ? ' (scheduled)' : ''}`);
    await recordClean(context, r.freedBytes);
    if (!quiet) {
        vscode.window.showInformationMessage(`Deleted ${r.removed} recordings and freed ${formatBytes(r.freedBytes)}.`);
    }
}

export async function invokeBrowserRecordingsManager(context: vscode.ExtensionContext): Promise<void> {
    const schedule = context.globalState.get<string>(KEY_SCHEDULE, 'off');
    const choice = await vscode.window.showQuickPick([
        { label: 'Delete all recordings', description: 'Antigravity browser recordings', key: 'all' as const },
        { label: 'Delete older recordings', description: 'Keep only today\'s recordings', key: 'older' as const },
        { label: 'Schedule automatic deletion', description: `Currently: ${schedule}`, key: 'schedule' as const },
        { label: BACK_LABEL, description: 'Return to the main menu', key: 'back' as const },
    ], { placeHolder: 'Browser recordings' });
    if (!choice) { return; }
    if (choice.key === 'back') {
        await vscode.commands.executeCommand('contextcleaner.mainMenu');
    } else if (choice.key === 'all') {
        await deleteRecordings(context, false, false);
    } else if (choice.key === 'older') {
        await deleteRecordings(context, true, false);
    } else {
        await configureSchedule(context);
    }
}

async function configureSchedule(context: vscode.ExtensionContext): Promise<void> {
    const current = context.globalState.get<string>(KEY_SCHEDULE, 'off');
    const choice = await vscode.window.showQuickPick([
        { label: 'Daily', description: 'Delete recordings older than today, once a day', value: 'daily' },
        { label: 'Weekly', description: 'Delete recordings older than today, once a week', value: 'weekly' },
        { label: 'Off', description: 'No automatic deletion', value: 'off' },
        { label: BACK_LABEL, description: 'Return to Browser Recordings', value: 'back' },
    ], { placeHolder: `Current schedule: ${current}` });
    if (!choice) { return; }
    if (choice.value === 'back') {
        await invokeBrowserRecordingsManager(context);
        return;
    }
    await context.globalState.update(KEY_SCHEDULE, choice.value);
    vscode.window.showInformationMessage(`Browser recordings: automatic deletion set to ${choice.label.toLowerCase()}.`);
    if (choice.value !== 'off') { await checkScheduledBrowserRecordingClean(context); }
}

/** Runs the scheduled cleanup quietly when it is due. */
export async function checkScheduledBrowserRecordingClean(context: vscode.ExtensionContext): Promise<void> {
    const schedule = context.globalState.get<string>(KEY_SCHEDULE, 'off');
    if (schedule === 'off') { return; }
    const lastRun = context.globalState.get<number>(KEY_LAST_RUN, 0);
    const interval = (schedule === 'weekly' ? 7 : 1) * 86_400_000;
    if (Date.now() - lastRun < interval) { return; }
    await deleteRecordings(context, true, true);
    await context.globalState.update(KEY_LAST_RUN, Date.now());
}
