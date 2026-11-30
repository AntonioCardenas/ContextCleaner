import * as vscode from 'vscode';
import { AiUsageController } from './aiUsage/controller';
import { checkScheduledBrowserRecordingClean, invokeBrowserRecordingsManager } from './browserRecordings';
import { runCleaner, runClearContext } from './cleaner';
import { freedSummary, showWhatsNew } from './growth';
import { invokeMcpInspector, invokeRefreshMcpConfig } from './mcpInspector';
import { invokeSessionManager } from './sessionManager';
import { activateStatusBar } from './statusBar';
import { log, outputChannel } from './utils';

interface MenuItem extends vscode.QuickPickItem {
    cmd: string;
}

export function activate(context: vscode.ExtensionContext) {
    activateStatusBar(context);

    const aiUsage = new AiUsageController(context);
    context.subscriptions.push(aiUsage);
    aiUsage.start();

    const register = (id: string, fn: (...args: unknown[]) => unknown) =>
        context.subscriptions.push(vscode.commands.registerCommand(id, fn));

    register('contextcleaner.mainMenu', async () => {
        const items: MenuItem[] = [
            { label: '$(home) Clean Current IDE', description: 'Scan first, then pick what to remove', cmd: 'contextcleaner.cleanCurrent' },
            { label: '$(layers) Deep Clean', description: 'Every installed IDE and AI tool cache', cmd: 'contextcleaner.cleanAll' },
            { label: '$(pulse) AI Usage', description: 'Claude Code and Antigravity usage and limits', cmd: 'contextcleaner.aiUsage' },
            { label: '$(plug) MCP Inspector', description: 'Every MCP server across your tools', cmd: 'contextcleaner.showMcps' },
            { label: '$(clear-all) Clear Workspace Context', description: 'Reset extension and AI state', cmd: 'contextcleaner.cleanContext' },
            { label: '$(save) Session Manager', description: 'Back up or restore browser and IDE profiles', cmd: 'contextcleaner.sessionManager' },
            { label: '$(device-camera-video) Browser Recordings', description: 'Delete or schedule cleanup', cmd: 'contextcleaner.browserRecordings' },
        ];
        const summary = freedSummary(context);
        const choice = await vscode.window.showQuickPick(items, {
            title: summary ? `Context Cleaner | ${summary}` : 'Context Cleaner',
            placeHolder: 'What would you like to do?',
        });
        if (choice) { await vscode.commands.executeCommand(choice.cmd); }
    });

    register('contextcleaner.cleanCurrent', () => runCleaner(context, 'current'));
    register('contextcleaner.cleanAll', () => runCleaner(context, 'all'));
    // Kept so old keybindings keep working.
    register('contextcleaner.cleaner', () => runCleaner(context, 'all'));
    register('contextcleaner.cleanContext', () => runClearContext(context));
    register('contextcleaner.sessionManager', () => invokeSessionManager(context));
    register('contextcleaner.showMcps', () => invokeMcpInspector(context));
    register('contextcleaner.refreshConfig', () => invokeRefreshMcpConfig(context));
    register('contextcleaner.browserRecordings', () => invokeBrowserRecordingsManager(context));
    register('contextcleaner.aiUsage', () => aiUsage.show());
    register('contextcleaner.aiUsage.refresh', () => aiUsage.refresh());
    register('contextcleaner.aiUsage.calibrate', () => aiUsage.calibrate());
    register('contextcleaner.openWalkthrough', () => vscode.commands.executeCommand(
        'workbench.action.openWalkthrough', 'yeoudev.contextcleaner#contextcleaner.gettingStarted', false));

    checkScheduledBrowserRecordingClean(context).catch(err => log(`[RECORDINGS] Scheduled cleanup failed: ${err}`));
    showWhatsNew(context).catch(() => undefined);
}

export function deactivate() {
    outputChannel.dispose();
}
