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
    mainMenuWrapper.tooltip = "ContextCleaner Main Menu";

    cleanCurrentWrapper = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 99);
    cleanCurrentWrapper.command = "contextcleaner.cleanCurrent";
    cleanCurrentWrapper.text = "$(home) Clean IDE";
    cleanCurrentWrapper.tooltip = "ContextCleaner: Clean Current IDE";

    cleanAllWrapper = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 98);
    cleanAllWrapper.command = "contextcleaner.cleanAll";
    cleanAllWrapper.text = "$(layers) Deep Clean";
    cleanAllWrapper.tooltip = "ContextCleaner: Deep Clean All";

    browserRecordingsWrapper = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 97);
    browserRecordingsWrapper.command = "contextcleaner.browserRecordings";
    browserRecordingsWrapper.text = "$(globe) Recordings";
    browserRecordingsWrapper.tooltip = "ContextCleaner: Browser Recordings";

    sessionManagerWrapper = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 96);
    sessionManagerWrapper.command = "contextcleaner.sessionManager";
    sessionManagerWrapper.text = "$(save) Backup";
    sessionManagerWrapper.tooltip = "ContextCleaner: Session Manager";

    const toggleViewModeWrapper = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 95);
    toggleViewModeWrapper.command = "contextcleaner.toggleViewMode";
    toggleViewModeWrapper.text = "$(layout)";
    toggleViewModeWrapper.tooltip = "ContextCleaner: Toggle Compact/Sidebar Mode";

    context.subscriptions.push(mainMenuWrapper, cleanCurrentWrapper, cleanAllWrapper, browserRecordingsWrapper, sessionManagerWrapper, toggleViewModeWrapper);
    toggleViewModeWrapper.show();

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
    const config = vscode.workspace.getConfiguration('contextcleaner');
    const statusBarConfig = vscode.workspace.getConfiguration('contextcleaner.statusBar');
    const displayLocation = config.get<string>('displayLocation', 'both');

    // Handle Sidebar Visibility
    const showSidebar = displayLocation === 'activityBar' || displayLocation === 'both';
    vscode.commands.executeCommand('setContext', 'contextcleaner.showSidebar', showSidebar);

    // Handle Status Bar Visibility
    const showStatusBar = displayLocation === 'statusBar' || displayLocation === 'both';

    if (!showStatusBar) {
        mainMenuWrapper.hide();
        cleanCurrentWrapper.hide();
        cleanAllWrapper.hide();
        browserRecordingsWrapper.hide();
        sessionManagerWrapper.hide();
        return;
    }

    // Apply granular status bar toggles if status bar is enabled
    if (statusBarConfig.get('showMainMenu')) { mainMenuWrapper.show(); } else { mainMenuWrapper.hide(); }
    if (statusBarConfig.get('showCleanCurrent')) { cleanCurrentWrapper.show(); } else { cleanCurrentWrapper.hide(); }
    if (statusBarConfig.get('showCleanAll')) { cleanAllWrapper.show(); } else { cleanAllWrapper.hide(); }
    if (statusBarConfig.get('showBrowserRecordings')) { browserRecordingsWrapper.show(); } else { browserRecordingsWrapper.hide(); }
    if (statusBarConfig.get('showSessionManager')) { sessionManagerWrapper.show(); } else { sessionManagerWrapper.hide(); }
}
