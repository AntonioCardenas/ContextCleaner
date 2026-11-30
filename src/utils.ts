import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { hostEnv, HostEnv } from './core/env';
import { identifyIde, userDataDirFromGlobalStorage } from './core/ides';
import { CurrentIde } from './core/targets';

export const isWin = process.platform === 'win32';
export const isMac = process.platform === 'darwin';
export const homeDir = os.homedir();

let cachedEnv: HostEnv | undefined;

export function getHostEnv(): HostEnv {
    cachedEnv ??= hostEnv();
    return cachedEnv;
}

/** Common per-user folders. Used by the Session Manager. */
export function getPaths() {
    const env = getHostEnv();
    return {
        local: isWin ? env.localAppData : env.userDataRoot,
        roaming: env.appData,
    };
}

/** Identifies the editor this extension is running in and its user data folder. */
export function getCurrentIde(context: vscode.ExtensionContext): CurrentIde {
    const userDataDir = userDataDirFromGlobalStorage(context.globalStorageUri.fsPath);
    const def = identifyIde({ userDataDir, uriScheme: vscode.env.uriScheme, appName: vscode.env.appName });
    return { def, name: def?.name ?? vscode.env.appName, userDataDir };
}

export const outputChannel = vscode.window.createOutputChannel('Context Cleaner');

export function log(message: string) {
    outputChannel.appendLine(`[${new Date().toLocaleTimeString()}] ${message}`);
}

export const BACK_LABEL = '$(arrow-left) Back';

export function shortPath(p: string): string {
    return p.startsWith(homeDir) ? `~${p.slice(homeDir.length)}` : p;
}

export function joinHome(...parts: string[]): string {
    return path.join(homeDir, ...parts);
}
