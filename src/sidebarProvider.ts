import * as vscode from 'vscode';

export class SidebarProvider implements vscode.WebviewViewProvider {
    _view?: vscode.WebviewView;
    _doc?: vscode.TextDocument;

    constructor(private readonly _extensionUri: vscode.Uri) {}

    public resolveWebviewView(webviewView: vscode.WebviewView) {
        this._view = webviewView;

        webviewView.webview.options = {
            enableScripts: true,
            localResourceRoots: [this._extensionUri],
        };

        webviewView.webview.html = this._getHtmlForWebview(webviewView.webview);

        webviewView.webview.onDidReceiveMessage(async (data) => {
            switch (data.type) {
                case 'executeCommand': {
                    vscode.commands.executeCommand(data.value);
                    break;
                }
                case 'onInfo': {
                    if (!data.value) { return; }
                    vscode.window.showInformationMessage(data.value);
                    break;
                }
                case 'onError': {
                    if (!data.value) { return; }
                    vscode.window.showErrorMessage(data.value);
                    break;
                }
            }
        });
    }

    public revive(panel: vscode.WebviewView) {
        this._view = panel;
    }

    private _getHtmlForWebview(webview: vscode.Webview) {
        // Get URIs for SVG icons
        const broomIconUri = webview.asWebviewUri(vscode.Uri.joinPath(this._extensionUri, 'resources', 'icons', 'broom.svg'));
        const floppyDiskIconUri = webview.asWebviewUri(vscode.Uri.joinPath(this._extensionUri, 'resources', 'icons', 'floppy-disk.svg'));
        const trashIconUri = webview.asWebviewUri(vscode.Uri.joinPath(this._extensionUri, 'resources', 'icons', 'trash.svg'));
        const houseIconUri = webview.asWebviewUri(vscode.Uri.joinPath(this._extensionUri, 'resources', 'icons', 'house.svg'));
        const stackIconUri = webview.asWebviewUri(vscode.Uri.joinPath(this._extensionUri, 'resources', 'icons', 'stack.svg'));
        const globeIconUri = webview.asWebviewUri(vscode.Uri.joinPath(this._extensionUri, 'resources', 'icons', 'globe.svg'));
        const plugsIconUri = webview.asWebviewUri(vscode.Uri.joinPath(this._extensionUri, 'resources', 'icons', 'plugs-connected.svg'));
        const refreshIconUri = webview.asWebviewUri(vscode.Uri.joinPath(this._extensionUri, 'resources', 'icons', 'refresh.svg'));

        // Basic CSS for VS Code Native Feel
        const styleHtml = `
            <style>
                body {
                    padding: 10px;
                    display: flex;
                    flex-direction: column;
                    gap: 10px;
                }
                .button-container {
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                }
                button {
                    background-color: var(--vscode-button-background);
                    color: var(--vscode-button-foreground);
                    border: none;
                    padding: 8px 12px;
                    text-align: left;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    font-family: var(--vscode-font-family);
                    font-size: var(--vscode-font-size);
                    border-radius: 2px;
                }
                button:hover {
                    background-color: var(--vscode-button-hoverBackground);
                }
                button img {
                    width: 16px;
                    height: 16px;
                    margin-right: 8px;
                    filter: brightness(0) invert(1);
                }
                h3 {
                    margin: 0 0 10px 0;
                    font-size: 11px;
                    text-transform: uppercase;
                    opacity: 0.8;
                }
            </style>
        `;

        return `<!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                ${styleHtml}
                <title>ContextCleaner Control Panel</title>
            </head>
            <body>
                <div class="button-container">
                    <h3>System</h3>
                    <button onclick="run('contextcleaner.cleanCurrent')"><img src="${houseIconUri}" alt=""/> Clean Current IDE</button>
                    <button onclick="run('contextcleaner.cleanAll')"><img src="${stackIconUri}" alt=""/> Deep Clean (All)</button>
                    
                    <h3>Session & Context</h3>
                    <button onclick="run('contextcleaner.sessionManager')"><img src="${floppyDiskIconUri}" alt=""/> Session Manager</button>
                    <button onclick="run('contextcleaner.cleanContext')"><img src="${trashIconUri}" alt=""/> Clear Workspace Context</button>
                    
                    <h3>Tools</h3>
                    <button onclick="run('contextcleaner.showMcps')"><img src="${plugsIconUri}" alt=""/> Active MCPs</button>
                    <button onclick="run('contextcleaner.refreshConfig')"><img src="${refreshIconUri}" alt=""/> Refresh Configs</button>

                    <h3>Recordings</h3>
                    <button onclick="run('contextcleaner.browserRecordings')"><img src="${globeIconUri}" alt=""/> Browser Recordings</button>
                </div>

                <script>
                    const vscode = acquireVsCodeApi();
                    function run(command) {
                        vscode.postMessage({ type: 'executeCommand', value: command });
                    }
                </script>
            </body>
            </html>`;
    }
}
