import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { BACK_LABEL, getPaths, log, isWin, isMac, homeDir } from './utils';

// Helper types
interface BrowserProfile {
    browser: string;
    name: string;
    path: string;
    email: string;
}

interface BackupMeta {
    Browser: string;
    ProfileName: string;
    Email: string;
    Date: string;
    Mode: string;
    /** Folder the backup restores into. Older backups lack it and fall back to the browser profile path. */
    RestoreTarget?: string;
}

function getBrowsers(): { [key: string]: string } {
    const paths = getPaths();
    if (isWin) {
        return {
            "Google Chrome": path.join(paths.local, 'Google', 'Chrome', 'User Data'),
            "Microsoft Edge": path.join(paths.local, 'Microsoft', 'Edge', 'User Data'),
            "Brave Browser": path.join(paths.local, 'BraveSoftware', 'Brave-Browser', 'User Data'),
            "Opera": path.join(paths.roaming, 'Opera Software', 'Opera Stable')
        };
    } else if (isMac) {
        return {
            "Google Chrome": path.join(homeDir, 'Library/Application Support/Google/Chrome'),
            "Microsoft Edge": path.join(homeDir, 'Library/Application Support/Microsoft Edge'),
            "Brave Browser": path.join(homeDir, 'Library/Application Support/BraveSoftware/Brave-Browser'),
            "Opera": path.join(homeDir, 'Library/Application Support/com.operasoftware.Opera')
        };
    } else {
        return {
            "Google Chrome": path.join(homeDir, '.config/google-chrome'),
            "Brave Browser": path.join(homeDir, '.config/BraveSoftware/Brave-Browser'),
            "Microsoft Edge": path.join(homeDir, '.config/microsoft-edge')
        };
    }
}

async function getBrowserProfiles(browserName: string, userDataPath: string): Promise<BrowserProfile[]> {
    const profiles: BrowserProfile[] = [];
    if (!fs.existsSync(userDataPath)) { return profiles; }

    try {
        const entries = await fs.promises.readdir(userDataPath, { withFileTypes: true });
        const dirs = entries.filter(d => d.isDirectory() && (d.name === "Default" || d.name.startsWith("Profile ")));

        for (const dir of dirs) {
            let email = "No Login";
            const fullPath = path.join(userDataPath, dir.name);
            const prefPath = path.join(fullPath, "Preferences");

            if (fs.existsSync(prefPath)) {
                try {
                    const content = await fs.promises.readFile(prefPath, 'utf8');
                    const json = JSON.parse(content);
                    if (json.account_info && json.account_info.length > 0) {
                        email = json.account_info[0].email;
                    } else if (json.google && json.google.services && json.google.services.username) {
                        email = json.google.services.username;
                    }
                } catch (e) { }
            }

            profiles.push({
                browser: browserName,
                name: dir.name,
                path: fullPath,
                email: email
            });
        }
    } catch (e) {
        log(`Error reading profiles for ${browserName}: ${e}`);
    }
    return profiles;
}

export async function invokeSessionManager(context: vscode.ExtensionContext) {
    const action = await vscode.window.showQuickPick(
        [
            { label: "Backup Browser Profile", description: "Save Chrome/Edge/Brave profiles" },
            { label: "Backup Antigravity App", description: "Save Antigravity/Gemini Desktop data" },
            { label: "Backup JetBrains IDE", description: "Save IntelliJ/WebStorm configs" },
            { label: "Restore Profile/App", description: "Restore from saved backups" },
            { label: "Open Backups Folder", description: "Show where backups are stored" },
            { label: BACK_LABEL, description: "Return to Main Menu" }
        ],
        { placeHolder: "Select Session Manager Action" }
    );

    if (!action) {return;}
    if (action.label === BACK_LABEL) {
        vscode.commands.executeCommand("contextcleaner.mainMenu");
        return;
    }

    if (action.label === "Backup Browser Profile") {
        await backupBrowserProfile(context);
    } else if (action.label === "Backup Antigravity App") {
        await backupAntigravityApp(context);
    } else if (action.label === "Backup JetBrains IDE") {
        await backupJetBrainsIDE(context);
    } else if (action.label === "Restore Profile/App") {
        await restoreSession(context);
    } else if (action.label === "Open Backups Folder") {
        await vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(await getSessionDataPath(context)));
    }
}

async function getSessionDataPath(context: vscode.ExtensionContext): Promise<string> {
    const storageUri = context.globalStorageUri;
    if (!fs.existsSync(storageUri.fsPath)) {
        await fs.promises.mkdir(storageUri.fsPath, { recursive: true });
    }
    const sessionPath = path.join(storageUri.fsPath, 'Sessions');
    if (!fs.existsSync(sessionPath)) {
        await fs.promises.mkdir(sessionPath, { recursive: true });
    }
    return sessionPath;
}

async function backupBrowserProfile(context: vscode.ExtensionContext) {
    const browsers = getBrowsers();
    const allProfiles: BrowserProfile[] = [];

    for (const [name, ppath] of Object.entries(browsers)) {
        const profs = await getBrowserProfiles(name, ppath);
        allProfiles.push(...profs);
    }

    if (allProfiles.length === 0) {
        vscode.window.showWarningMessage("No browser profiles found.");
        return;
    }

    const selectedProfile = await vscode.window.showQuickPick(
        [
            ...allProfiles.map(p => ({
                label: `${p.browser} - ${p.email}`,
                description: p.name,
                detail: p.path,
                profile: p
            })),
            { label: BACK_LABEL, description: "Return to Session Manager", detail: "", profile: null as any }
        ],
        { placeHolder: "Select Profile to Backup" }
    );

    if (!selectedProfile) {return;}
    if (selectedProfile.label === BACK_LABEL) {
        await invokeSessionManager(context);
        return;
    }

    const mode = await vscode.window.showQuickPick(
        [{ label: "Light", description: "~20MB (Login & Sessions)" }, { label: "Full", description: "~500MB+ (Entire Profile)" }],
        { placeHolder: "Select Backup Mode" }
    );

    if (!mode) {return;}

    const p = selectedProfile.profile;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const safeEmail = p.email.replace(/[^a-zA-Z0-9@-]/g, '_');
    const tag = mode.label;
    
    const sessionDataPath = await getSessionDataPath(context);
    const dest = path.join(sessionDataPath, p.browser, `${safeEmail}_${tag}_${timestamp}`);

    log(`Backing up ${p.browser} (${p.email}) to ${dest}...`);

    await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: "Backing up Profile...",
        cancellable: false
    }, async () => {
        try {
            await fs.promises.mkdir(dest, { recursive: true });

            if (tag === "Light") {
                const essentialFiles = ["Cookies", "Login Data", "Web Data", "Preferences", "Secure Preferences", "Extension Cookies", "Local State"];
                const essentialFolders = ["Local Extension Settings", "Sync Data", "Local Storage", "Databases"];

                for (const file of essentialFiles) {
                    const fPath = path.join(p.path, file);
                    if (fs.existsSync(fPath)) {
                        await fs.promises.copyFile(fPath, path.join(dest, file));
                    }
                }
                for (const folder of essentialFolders) {
                    const dPath = path.join(p.path, folder);
                    if (fs.existsSync(dPath)) {
                         // fs.cp is available in Node 16.7+
                        await fs.promises.cp(dPath, path.join(dest, folder), { recursive: true });
                    }
                }
            } else {
                 await fs.promises.cp(p.path, dest, { recursive: true });
            }

            const meta: BackupMeta = {
                Browser: p.browser,
                ProfileName: p.name,
                Email: p.email,
                Date: timestamp,
                Mode: tag,
                RestoreTarget: p.path
            };
            await fs.promises.writeFile(path.join(dest, "meta.json"), JSON.stringify(meta, null, 2));
            
            log(`Backup Saved: ${dest}`);
            vscode.window.showInformationMessage(`Backup (${tag}) Complete!`);
        } catch (e: any) {
            log(`Backup Failed: ${e.message}`);
            vscode.window.showErrorMessage(`Backup Failed: ${e.message}`);
        }
    });
}

async function backupAntigravityApp(context: vscode.ExtensionContext) {
    const paths = getPaths();
    // Assuming 'Antigravity' folder logic from PS script: 
    // Win: APPDATA\Antigravity, Mac: Lib/App Support/Antigravity
    let agPath = isWin ? path.join(paths.roaming, 'Antigravity') : path.join(paths.local, 'Antigravity');
    
    // Check if it exists in local vs roaming if not found? 
    if(!fs.existsSync(agPath) && isWin) {
         agPath = path.join(paths.local, 'Antigravity');
    }

    if (!fs.existsSync(agPath)) {
        vscode.window.showWarningMessage("Antigravity Desktop App data not found.");
        return;
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const sessionDataPath = await getSessionDataPath(context);
    const dest = path.join(sessionDataPath, "Antigravity_Desktop", `_${timestamp}`);

    log(`Backing up Antigravity App Data to ${dest}...`);

    await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: "Backing up Antigravity App...",
        cancellable: false
    }, async () => {
        try {
            await fs.promises.mkdir(dest, { recursive: true });
            await fs.promises.cp(agPath, dest, { recursive: true });

            const meta: BackupMeta = {
                Browser: "Antigravity Desktop",
                ProfileName: "Roaming",
                Email: "Desktop App",
                Date: timestamp,
                Mode: "Full",
                RestoreTarget: agPath
            };
            await fs.promises.writeFile(path.join(dest, "meta.json"), JSON.stringify(meta, null, 2));

            log(`App Backup Complete: ${dest}`);
            vscode.window.showInformationMessage("App Backup Complete!");
        } catch (e: any) {
            log(`Backup Failed: ${e.message}`);
            vscode.window.showErrorMessage(`Backup Failed: ${e.message}`);
        }
    });
}

async function backupJetBrainsIDE(context: vscode.ExtensionContext) {
    const paths = getPaths();
    // JetBrains config paths per platform
    let jetbrainsPath = isMac 
        ? path.join(homeDir, 'Library/Application Support/JetBrains')
        : isWin 
            ? path.join(paths.roaming, 'JetBrains')
            : path.join(homeDir, '.config/JetBrains');

    if (!fs.existsSync(jetbrainsPath)) {
        vscode.window.showWarningMessage("No JetBrains IDE configurations found.");
        return;
    }

    // List available IDE configs
    const dirs = await fs.promises.readdir(jetbrainsPath, { withFileTypes: true });
    const ideConfigs = dirs.filter(d => d.isDirectory()).map(d => ({
        label: d.name,
        description: path.join(jetbrainsPath, d.name),
        path: path.join(jetbrainsPath, d.name)
    }));

    if (ideConfigs.length === 0) {
        vscode.window.showWarningMessage("No JetBrains IDE configurations found.");
        return;
    }

    // Add Back Option
    const pickItems: (vscode.QuickPickItem & { path?: string })[] = [
        ...ideConfigs.map(c => ({
            label: c.label,
            description: c.description,
            path: c.path
        })),
        { label: BACK_LABEL, description: "Return to Session Manager" }
    ];

    const selectedIDE = await vscode.window.showQuickPick(pickItems, {
        placeHolder: "Select JetBrains IDE to Backup"
    });

    if (!selectedIDE) {return;}
    if (selectedIDE.label === BACK_LABEL) {
        await invokeSessionManager(context);
        return;
    }

    if (!selectedIDE.path) {
        return;
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const sessionDataPath = await getSessionDataPath(context);
    const dest = path.join(sessionDataPath, "JetBrains", `${selectedIDE.label}_${timestamp}`);

    log(`Backing up JetBrains IDE (${selectedIDE.label}) to ${dest}...`);

    await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: `Backing up ${selectedIDE.label}...`,
        cancellable: false
    }, async () => {
        try {
            await fs.promises.mkdir(dest, { recursive: true });
            await fs.promises.cp(selectedIDE.path!, dest, { recursive: true });

            const meta: BackupMeta = {
                Browser: `JetBrains ${selectedIDE.label}`,
                ProfileName: selectedIDE.label,
                Email: "IDE Config",
                Date: timestamp,
                Mode: "Full",
                RestoreTarget: selectedIDE.path
            };
            await fs.promises.writeFile(path.join(dest, "meta.json"), JSON.stringify(meta, null, 2));

            log(`JetBrains Backup Complete: ${dest}`);
            vscode.window.showInformationMessage(`${selectedIDE.label} Backup Complete!`);
        } catch (e: any) {
            log(`Backup Failed: ${e.message}`);
            vscode.window.showErrorMessage(`Backup Failed: ${e.message}`);
        }
    });
}

async function restoreSession(context: vscode.ExtensionContext) {
    const sessionDataPath = await getSessionDataPath(context);
    
    // Recursive search for meta.json is tricky in Node without a helper
    // We'll implemented a simple recursive walker
    async function findMetaFiles(dir: string): Promise<string[]> {
        let results: string[] = [];
        const update = await fs.promises.readdir(dir, { withFileTypes: true });
        for (const dirent of update) {
            const res = path.resolve(dir, dirent.name);
            if (dirent.isDirectory()) {
                results = results.concat(await findMetaFiles(res));
            } else if (dirent.name === 'meta.json') {
                results.push(res);
            }
        }
        return results;
    }

    const metaFiles = await findMetaFiles(sessionDataPath);
    if (metaFiles.length === 0) {
        vscode.window.showWarningMessage("No backups found.");
        return;
    }

    const backups = [];
    for (const mf of metaFiles) {
        try {
            const content = await fs.promises.readFile(mf, 'utf8');
            const json = JSON.parse(content) as BackupMeta;
            backups.push({
                meta: json,
                path: path.dirname(mf)
            });
        } catch (e) {}
    }

    const selectedBackup = await vscode.window.showQuickPick(
        [
            ...backups.map(b => ({
                label: `${b.meta.Browser} - ${b.meta.Email}`,
                description: b.meta.Date,
                detail: `Mode: ${b.meta.Mode}`,
                backup: b
            })),
            { label: BACK_LABEL, description: "Return to Session Manager", detail: "", backup: null as any }
        ],
        { placeHolder: "Select Backup to Restore" }
    );

    if (!selectedBackup) {return;}
    if (selectedBackup.label === BACK_LABEL) {
        await invokeSessionManager(context);
        return;
    }

    const b = selectedBackup.backup;
    let destPath = "";

    if (b.meta.RestoreTarget) {
        destPath = b.meta.RestoreTarget;
    } else if (b.meta.Browser === "Antigravity Desktop") {
         const paths = getPaths();
         destPath = isWin ? path.join(paths.roaming, 'Antigravity') : path.join(paths.local, 'Antigravity');
    } else {
        const browsers = getBrowsers();
        const root = browsers[b.meta.Browser];
        if (!root) {
            vscode.window.showErrorMessage(`Browser ${b.meta.Browser} not configured on this OS.`);
            return;
        }
        destPath = path.join(root, b.meta.ProfileName);
    }

    const confirm = await vscode.window.showWarningMessage(
        `Restore this backup into ${destPath}?`,
        {
            modal: true,
            detail: `Close ${b.meta.Browser} completely before continuing. Files in the target folder with the same names are overwritten.`
        },
        "Restore"
    );

    if (confirm !== "Restore") {return;}

    await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: "Restoring Session...",
        cancellable: false
    }, async () => {
        try {
            await fs.promises.cp(b.path, destPath, {
                recursive: true,
                force: true,
                filter: (src: string) => path.basename(src) !== 'meta.json'
            });
            
            log(`Restore Successful to ${destPath}`);
            vscode.window.showInformationMessage("Restore Successful!");
        } catch (e: any) {
            log(`Restore Failed: ${e.message}`);
            vscode.window.showErrorMessage(`Restore Failed: ${e.message}`);
        }
    });

}
