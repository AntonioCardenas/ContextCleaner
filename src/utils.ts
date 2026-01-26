import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';

export const isWin = process.platform === 'win32';
export const isMac = process.platform === 'darwin';
export const isLinux = process.platform === 'linux';

export const homeDir = os.homedir();

export function getPaths() {
    return {
        temp: isWin ? process.env.TEMP || os.tmpdir() : '/tmp',
        winTemp: isWin ? path.join(process.env.WINDIR || 'C:\\Windows', 'Temp') : null,
        prefetch: isWin ? path.join(process.env.WINDIR || 'C:\\Windows', 'Prefetch') : null,
        local: isWin ? process.env.LOCALAPPDATA || '' : 
               isMac ? path.join(homeDir, 'Library/Application Support') : 
               path.join(homeDir, '.config'),
        roaming: isWin ? process.env.APPDATA || '' : 
                 isMac ? path.join(homeDir, 'Library/Application Support') : 
                 path.join(homeDir, '.config')
    };
}

export interface EditorPaths {
    name: string;
    configPath: string; // User data / Config
    cachePath?: string;
    workspaceStorage?: string;
}

export function getEditorPaths(): EditorPaths[] {
    const p = getPaths();
    const editors: EditorPaths[] = [];
    
    // Helper to add editor if path exists
    const checkAndAdd = (name: string, p1: string, p2?: string) => {
        let targets = [p1];
        if (p2) {targets.push(p2);}
        
        for (const t of targets) {
             if (fs.existsSync(t)) {
                editors.push({
                    name: name,
                    configPath: t,
                    workspaceStorage: path.join(t, 'User', 'workspaceStorage'),
                    cachePath: isWin ? path.join(p.local!, name, 'Cache') : 
                               isMac ? path.join(homeDir, 'Library/Caches', name) : 
                               path.join(homeDir, '.cache', name.toLowerCase())
                });
                break; // Found one valid root
             }
        }
    };

    if (isWin) {
        checkAndAdd("VSCode", path.join(p.roaming, 'Code'));
        checkAndAdd("Cursor", path.join(p.roaming, 'Cursor'));
        checkAndAdd("VSCodium", path.join(p.roaming, 'VSCodium'));
        checkAndAdd("Windsurf", path.join(p.roaming, 'Windsurf'));
        // Antigravity (Gemini CLI)
        const antigravityPath = path.join(homeDir, '.gemini');
        if (fs.existsSync(antigravityPath)) {
            editors.push({
                name: "Antigravity",
                configPath: antigravityPath,
                cachePath: path.join(antigravityPath, 'cache')
            });
        }
        // JetBrains IDEs
        const jetbrainsPath = path.join(p.roaming, 'JetBrains');
        if (fs.existsSync(jetbrainsPath)) {
            editors.push({
                name: "JetBrains",
                configPath: jetbrainsPath,
                cachePath: path.join(p.local, 'JetBrains')
            });
        }
    } else if (isMac) {
        checkAndAdd("VSCode", path.join(p.roaming, 'Code'));
        checkAndAdd("Cursor", path.join(p.roaming, 'Cursor'));
        checkAndAdd("VSCodium", path.join(p.roaming, 'VSCodium'));
        checkAndAdd("Windsurf", path.join(p.roaming, 'Windsurf'));
        // Antigravity (Gemini CLI)
        const antigravityPath = path.join(homeDir, '.gemini');
        if (fs.existsSync(antigravityPath)) {
            editors.push({
                name: "Antigravity",
                configPath: antigravityPath,
                cachePath: path.join(homeDir, 'Library/Caches', 'Antigravity')
            });
        }
        // JetBrains IDEs
        const jetbrainsPath = path.join(homeDir, 'Library/Application Support/JetBrains');
        if (fs.existsSync(jetbrainsPath)) {
            editors.push({
                name: "JetBrains",
                configPath: jetbrainsPath,
                cachePath: path.join(homeDir, 'Library/Caches/JetBrains')
            });
        }
    } else {
        checkAndAdd("VSCode", path.join(p.roaming, 'Code'));
        checkAndAdd("Cursor", path.join(p.roaming, 'Cursor'));
        checkAndAdd("VSCodium", path.join(p.roaming, 'VSCodium'));
        // Antigravity (Gemini CLI)
        const antigravityPath = path.join(homeDir, '.gemini');
        if (fs.existsSync(antigravityPath)) {
            editors.push({
                name: "Antigravity",
                configPath: antigravityPath,
                cachePath: path.join(homeDir, '.cache', 'antigravity')
            });
        }
        // JetBrains IDEs
        const jetbrainsPath = path.join(homeDir, '.config/JetBrains');
        if (fs.existsSync(jetbrainsPath)) {
            editors.push({
                name: "JetBrains",
                configPath: jetbrainsPath,
                cachePath: path.join(homeDir, '.cache/JetBrains')
            });
        }
    }
    
    return editors;
}

// Add fs import
import * as fs from 'fs';


export const outputChannel = vscode.window.createOutputChannel("ContextCleaner");

export function log(message: string) {
    outputChannel.appendLine(`[${new Date().toLocaleTimeString()}] ${message}`);
}

export function getCurrentIde(): string {
    const appName = vscode.env.appName;
    if (appName.includes("Cursor")) { return "Cursor"; }
    if (appName.includes("Windsurf")) { return "Windsurf"; }
    if (appName.includes("VSCodium")) { return "VSCodium"; }
    // Check for Antigravity specific indicators if appName is generic
    // Since Antigravity seems to be the agent environment, we might infer it if we are in that context, 
    // but usually extensions run in the host.
    // If exact match isn't found, default to VS Code or whatever name it reports.
    return appName; 
}
