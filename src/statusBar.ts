import * as vscode from 'vscode';

let mainMenuWrapper: vscode.StatusBarItem;
let cleanCurrentWrapper: vscode.StatusBarItem;
let cleanAllWrapper: vscode.StatusBarItem;
let sessionManagerWrapper: vscode.StatusBarItem;
let browserRecordingsWrapper: vscode.StatusBarItem;

export function activateStatusBar(context: vscode.ExtensionContext) {
    // Create Items
    mainMenuWrapper = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    mainMenuWrapper.command = "contextcleaner.mainMenu";
    mainMenuWrapper.text = "$(trash) Cleaner";
    mainMenuWrapper.name = "Context Cleaner";
    mainMenuWrapper.tooltip = "Context Cleaner: main menu (Ctrl+Alt+C / Cmd+Alt+C)";

    cleanCurrentWrapper = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 99);
    cleanCurrentWrapper.command = "contextcleaner.cleanCurrent";
    cleanCurrentWrapper.text = "$(home) Clean IDE";
    cleanCurrentWrapper.tooltip = "Context Cleaner: Clean Current IDE";

    cleanAllWrapper = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 98);
    cleanAllWrapper.command = "contextcleaner.cleanAll";
    cleanAllWrapper.text = "$(layers) Deep Clean";
    cleanAllWrapper.tooltip = "Context Cleaner: Deep Clean All";

    browserRecordingsWrapper = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 97);
    browserRecordingsWrapper.command = "contextcleaner.browserRecordings";
    browserRecordingsWrapper.text = "$(device-camera-video) Recordings";
    browserRecordingsWrapper.tooltip = "Context Cleaner: Browser Recordings";

    sessionManagerWrapper = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 96);
    sessionManagerWrapper.command = "contextcleaner.sessionManager";
    sessionManagerWrapper.text = "$(save) Backup";
    sessionManagerWrapper.tooltip = "Context Cleaner: Session Manager";

    context.subscriptions.push(mainMenuWrapper, cleanCurrentWrapper, cleanAllWrapper, browserRecordingsWrapper, sessionManagerWrapper);

    // Initial Update
    updateStatusBar();

    // Listen for Config Changes
    context.subscriptions.push(vscode.workspace.onDidChangeConfiguration(e => {
        if (e.affectsConfiguration('contextcleaner')) {
            updateStatusBar();
        }
    }));
}

function updateStatusBar() {
    const statusBarConfig = vscode.workspace.getConfiguration('contextcleaner.statusBar');

    // Apply granular status bar toggles
    if (statusBarConfig.get('showMainMenu')) { mainMenuWrapper.show(); } else { mainMenuWrapper.hide(); }
    if (statusBarConfig.get('showCleanCurrent')) { cleanCurrentWrapper.show(); } else { cleanCurrentWrapper.hide(); }
    if (statusBarConfig.get('showCleanAll')) { cleanAllWrapper.show(); } else { cleanAllWrapper.hide(); }
    if (statusBarConfig.get('showBrowserRecordings')) { browserRecordingsWrapper.show(); } else { browserRecordingsWrapper.hide(); }
    if (statusBarConfig.get('showSessionManager')) { sessionManagerWrapper.show(); } else { sessionManagerWrapper.hide(); }
}
