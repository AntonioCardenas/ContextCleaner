// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';
import { invokeCleaner, invokeClearContext } from './cleaner';
import { invokeSessionManager } from './sessionManager';
import { invokeNetworkTools } from './network';
import { invokeRegionInspector } from './region';
import { invokeMcpInspector } from './mcpInspector';
import { outputChannel } from './utils';

export function activate(context: vscode.ExtensionContext) {
	console.log('Congratulations, your extension "contextcleaner" is now active!');

	// Main Menu Command
	const mainMenuDisposable = vscode.commands.registerCommand('contextcleaner.mainMenu', async () => {
		const choice = await vscode.window.showQuickPick(
			[
				{ label: "1. System Cleaner", description: "Clean Junk & Antigravity Traces", cmd: "contextcleaner.cleaner" },
				{ label: "2. Session Manager", description: "Backup/Restore Browser Profiles", cmd: "contextcleaner.sessionManager" },
				{ label: "3. Network Optimizer", description: "Fix Connection & DNS", cmd: "contextcleaner.networkTools" },
				{ label: "4. Region Inspector", description: "Check/Change Account Region", cmd: "contextcleaner.regionInspector" },
                { label: "5. Clear Context", description: "Clear Workspace Storage", cmd: "contextcleaner.cleanContext" },
                { label: "6. Active MCPs", description: "Show running MCP Servers", cmd: "contextcleaner.showMcps" }
			],
			{ placeHolder: "Antigravity Cleaner Main Menu" }
		);

		if (choice) {
			vscode.commands.executeCommand(choice.cmd);
		}
	});

	// Individual Module Commands
	const cleanerDisposable = vscode.commands.registerCommand('contextcleaner.cleaner', async () => {
		const mode = await vscode.window.showQuickPick(["Dry Run (Analyze Only)", "Quick Clean (Standard)"], { placeHolder: "Select Cleaner Mode" });
		if (!mode) return;
		await invokeCleaner(mode.startsWith("Dry Run"));
	});

	const sessionDisposable = vscode.commands.registerCommand('contextcleaner.sessionManager', () => invokeSessionManager(context));
	const networkDisposable = vscode.commands.registerCommand('contextcleaner.networkTools', () => invokeNetworkTools());
	const regionDisposable = vscode.commands.registerCommand('contextcleaner.regionInspector', () => invokeRegionInspector());
    const contextDisposable = vscode.commands.registerCommand('contextcleaner.cleanContext', () => invokeClearContext(context));
    const mcpDisposable = vscode.commands.registerCommand('contextcleaner.showMcps', () => invokeMcpInspector());

	context.subscriptions.push(mainMenuDisposable, cleanerDisposable, sessionDisposable, networkDisposable, regionDisposable, contextDisposable, mcpDisposable);
}

export function deactivate() {
	if (outputChannel) {
		outputChannel.dispose();
	}
}
