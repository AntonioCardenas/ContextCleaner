// Known VS Code-family editors and where they keep their data.
import * as fs from 'fs';
import * as path from 'path';
import { HostEnv } from './env';

export type IdeId = 'vscode' | 'vscode-insiders' | 'vscodium' | 'cursor' | 'windsurf' | 'antigravity-ide' | 'antigravity';

export interface IdeDef {
    id: IdeId;
    name: string;
    /** Folder name of the user data directory under HostEnv.userDataRoot. */
    dataDirName: string;
    /** macOS bundle ids; ~/Library/Caches/<id> holds OS-level caches. */
    macBundleIds: string[];
    /** vscode.env.uriScheme values reported by this editor. */
    uriSchemes: string[];
    /** Words that identify the editor in vscode.env.appName. */
    appNameHints: string[];
}

export const IDES: IdeDef[] = [
    { id: 'vscode', name: 'VS Code', dataDirName: 'Code', macBundleIds: ['com.microsoft.VSCode'], uriSchemes: ['vscode'], appNameHints: ['visual studio code'] },
    { id: 'vscode-insiders', name: 'VS Code Insiders', dataDirName: 'Code - Insiders', macBundleIds: ['com.microsoft.VSCodeInsiders'], uriSchemes: ['vscode-insiders'], appNameHints: ['insiders'] },
    { id: 'vscodium', name: 'VSCodium', dataDirName: 'VSCodium', macBundleIds: ['com.vscodium'], uriSchemes: ['vscodium'], appNameHints: ['vscodium'] },
    { id: 'cursor', name: 'Cursor', dataDirName: 'Cursor', macBundleIds: ['com.todesktop.230313mzl4w4u92'], uriSchemes: ['cursor'], appNameHints: ['cursor'] },
    { id: 'windsurf', name: 'Windsurf', dataDirName: 'Windsurf', macBundleIds: ['com.exafunction.windsurf'], uriSchemes: ['windsurf'], appNameHints: ['windsurf'] },
    // Listed before 'antigravity' so "Antigravity IDE" is matched by the more specific entry.
    { id: 'antigravity-ide', name: 'Antigravity IDE', dataDirName: 'Antigravity IDE', macBundleIds: ['com.google.antigravity-ide'], uriSchemes: ['antigravity-ide'], appNameHints: ['antigravity ide'] },
    { id: 'antigravity', name: 'Antigravity', dataDirName: 'Antigravity', macBundleIds: ['com.google.antigravity'], uriSchemes: ['antigravity'], appNameHints: ['antigravity'] },
];

export interface IdeInstall {
    def: IdeDef;
    userDataDir: string;
}

export function ideById(id: IdeId): IdeDef {
    const def = IDES.find(i => i.id === id);
    if (!def) { throw new Error(`Unknown IDE ${id}`); }
    return def;
}

export function userDataDirFor(env: HostEnv, def: IdeDef): string {
    return path.join(env.userDataRoot, def.dataDirName);
}

/** Editors whose user data folder exists on this machine. */
export function findInstalledIdes(env: HostEnv): IdeInstall[] {
    return IDES
        .map(def => ({ def, userDataDir: userDataDirFor(env, def) }))
        .filter(i => isDir(i.userDataDir));
}

/**
 * Walks up from the extension's globalStorage path to the editor's user data
 * folder (the parent of the "User" folder). Works for any VS Code fork,
 * profiles and portable installs.
 */
export function userDataDirFromGlobalStorage(globalStoragePath: string): string | undefined {
    let current = path.resolve(globalStoragePath);
    for (let i = 0; i < 8; i++) {
        const parent = path.dirname(current);
        if (parent === current) { return undefined; }
        if (path.basename(current) === 'User') { return parent; }
        current = parent;
    }
    return undefined;
}

/** Identifies the running editor from the best signals available. */
export function identifyIde(signals: { userDataDir?: string; uriScheme?: string; appName?: string }): IdeDef | undefined {
    if (signals.userDataDir) {
        const base = path.basename(signals.userDataDir).toLowerCase();
        const byDir = IDES.find(i => i.dataDirName.toLowerCase() === base);
        if (byDir) { return byDir; }
    }
    if (signals.uriScheme) {
        const scheme = signals.uriScheme.toLowerCase();
        const byScheme = IDES.find(i => i.uriSchemes.includes(scheme));
        if (byScheme) { return byScheme; }
    }
    if (signals.appName) {
        const name = signals.appName.toLowerCase();
        // Check the more specific hints first so "Visual Studio Code - Insiders" maps to Insiders.
        const ordered = [...IDES].sort((a, b) => (a.id === 'vscode' ? 1 : 0) - (b.id === 'vscode' ? 1 : 0));
        const byName = ordered.find(i => i.appNameHints.some(h => name.includes(h)));
        if (byName) { return byName; }
    }
    return undefined;
}

export function isDir(p: string): boolean {
    try {
        return fs.statSync(p).isDirectory();
    } catch {
        return false;
    }
}

export function isFile(p: string): boolean {
    try {
        return fs.statSync(p).isFile();
    } catch {
        return false;
    }
}
