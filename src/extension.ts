import * as vscode from 'vscode';
import { invokeCleaner, invokeClearContext } from './cleaner';
import { invokeSessionManager } from './sessionManager';
import { invokeMcpInspector, invokeRefreshMcpConfig } from './mcpInspector';
import { SidebarProvider } from './sidebarProvider';
import { outputChannel } from './utils';
import { invokeBrowserRecordingsManager, checkScheduledBrowserRecordingClean } from './browserRecordings';
import { activateStatusBar } from './statusBar';

export function activate(context: vscode.ExtensionContext) {
	console.log('Congratulations, your extension "contextcleaner" is now active!');

    // Initialize Status Bar
    activateStatusBar(context);

    // Check for scheduled background tasks
    checkScheduledBrowserRecordingClean(context).catch(err => console.error(err));

    // Register Sidebar Provider
    const sidebarProvider = new SidebarProvider(context.extensionUri);
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider("contextcleaner-sidebar", sidebarProvider)
    );

	// Main Menu Command
	const mainMenuDisposable = vscode.commands.registerCommand('contextcleaner.mainMenu', async () => {
		const choice = await vscode.window.showQuickPick(
			[
				{ label: "1. Clean Current IDE Only", description: "Safe - Targets only the active editor", cmd: "contextcleaner.cleanCurrent" },
                { label: "2. Deep Clean (All IDEs)", description: "CAUTION - Targets ALL development tools", cmd: "contextcleaner.cleanAll" },
				{ label: "3. Session Manager", description: "Backup/Restore Browser Profiles", cmd: "contextcleaner.sessionManager" },
                { label: "4. Clear Context", description: "Clear Workspace Storage", cmd: "contextcleaner.cleanContext" },
                { label: "5. Active MCPs", description: "Show running MCP Servers", cmd: "contextcleaner.showMcps" },
                { label: "6. Browser Recordings", description: "Manage or Schedule Deletion", cmd: "contextcleaner.browserRecordings" }
			],
			{ placeHolder: "Antigravity Cleaner Main Menu" }
		);

		if (choice) {
			vscode.commands.executeCommand(choice.cmd);
		}
	});

	// Individual Module Commands



	const cleanCurrentDisposable = vscode.commands.registerCommand('contextcleaner.cleanCurrent', async () => {
		// Clean ONLY the current IDE context
		const dryRunChoice = await vscode.window.showQuickPick(
            [{ label: "Dry Run", description: "Safe - Analyzing Only" }, { label: "Quick Clean", description: "CAUTION - Permanently Deletes Items for Current IDE" }],
            { placeHolder: "Select Mode for Current IDE Only" }
        );
		if (!dryRunChoice) {return;}
		await invokeCleaner(dryRunChoice.label === "Dry Run", 'current');
	});

	const cleanAllDisposable = vscode.commands.registerCommand('contextcleaner.cleanAll', async () => {
		// Clean EVERYTHING (Deep Clean)
		const dryRunChoice = await vscode.window.showQuickPick(
            [{ label: "Dry Run", description: "Safe - Analyzing Only" }, { label: "Deep Clean", description: "CAUTION - Permanently Deletes Items for ALL IDEs" }],
            { placeHolder: "Select Mode for Deep Clean (All Tools)" }
        );
		if (!dryRunChoice) {return;}
		await invokeCleaner(dryRunChoice.label === "Dry Run", 'all');
	});

	const sessionDisposable = vscode.commands.registerCommand('contextcleaner.sessionManager', () => invokeSessionManager(context));

    const contextDisposable = vscode.commands.registerCommand('contextcleaner.cleanContext', () => invokeClearContext(context));
    const mcpDisposable = vscode.commands.registerCommand('contextcleaner.showMcps', () => invokeMcpInspector());
    const mcpRefreshDisposable = vscode.commands.registerCommand('contextcleaner.refreshConfig', () => invokeRefreshMcpConfig());
    const browserRecordingsDisposable = vscode.commands.registerCommand('contextcleaner.browserRecordings', () => invokeBrowserRecordingsManager(context));

	const toggleViewModeDisposable = vscode.commands.registerCommand('contextcleaner.toggleViewMode', async () => {
		const config = vscode.workspace.getConfiguration('contextcleaner');
		const currentMode = config.get<string>('displayLocation', 'both');
		const newMode = currentMode === 'statusBar' ? 'both' : 'statusBar';
		
		await config.update('displayLocation', newMode, vscode.ConfigurationTarget.Global);
		vscode.window.setStatusBarMessage(`Switched to ${newMode === 'statusBar' ? 'Compact' : 'Sidebar'} Mode`, 3000);
	});

	context.subscriptions.push(
        mainMenuDisposable, 
        cleanCurrentDisposable, 
        cleanAllDisposable, 
        sessionDisposable, 
        contextDisposable, 
        mcpDisposable, 
        mcpRefreshDisposable,
        browserRecordingsDisposable,
        toggleViewModeDisposable
    );
}

export function deactivate() {
	if (outputChannel) {
		outputChannel.dispose();
	}
}
