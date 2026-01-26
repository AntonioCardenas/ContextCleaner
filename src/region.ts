import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import * as childProcess from 'child_process';
import { getPaths, log, isWin, isMac, isLinux, homeDir } from './utils';

interface BrowserProfile {
    browser: string;
    name: string;
    path: string;
    email: string;
}

// Duplicated helper (should optimally be exported from sessionManager or a separate helper, but keep isolated for now to avoid circular deps if refactored later)
// For now, let's copy the logic or move it to utils. 
// Given the plan, I'll duplicate quickly or I can export it from utils if I refactored.
// Let's implement a simplified version here or reuse logic.
// Efficient way: Refactor getBrowsers/getBrowserProfiles to utils or a shared 'browserUtils.ts'. 
// For speed and modularity in this task, I'll keep it here but acknowledging technical debt.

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
                    if (json.account_info && json.account_info.length > 0) {email = json.account_info[0].email;}
                    else if (json.google && json.google.services && json.google.services.username) {email = json.google.services.username;}
                } catch (e) { }
            }
            profiles.push({ browser: browserName, name: dir.name, path: fullPath, email: email });
        }
    } catch (e) { log(`Error reading profiles: ${e}`); }
    return profiles;
}

export async function invokeRegionInspector() {
    // Pre-check option
    const runCheck = await vscode.window.showQuickPick(["Yes", "No"], { placeHolder: "Launch Pre-Check? (Opens IP/Leak Test)" });
    if (runCheck === "Yes") {
        vscode.env.openExternal(vscode.Uri.parse("https://browserleaks.com/ip"));
        vscode.window.showInformationMessage("Checking leaks... ensure 'WebRTC Leak' is NOT showing your real IP.");
    }

    const browsers = getBrowsers();
    const allProfiles: BrowserProfile[] = [];
    for (const [name, ppath] of Object.entries(browsers)) {
        allProfiles.push(...await getBrowserProfiles(name, ppath));
    }

    if (allProfiles.length === 0) {
        vscode.window.showWarningMessage("No supported browser profiles found.");
        return;
    }

    const selected = await vscode.window.showQuickPick(
        allProfiles.map(p => ({
            label: `${p.browser} - ${p.email}`,
            description: p.name,
            profile: p
        })),
        { placeHolder: "Select Profile to Inspect" }
    );

    if (!selected) {return;}

    const target = selected.profile;
    const url = "https://policies.google.com/country-association-form";
    log(`Opening Region Settings for: ${target.email}`);

    try {
        launchBrowser(target, url);
        vscode.window.showInformationMessage(`Launched ${target.browser}. Check the page for 'Country Association'.`);
    } catch (e: any) {
        log(`Launch Error: ${e.message}`);
        vscode.window.showErrorMessage("Could not launch browser automatically.");
        vscode.env.openExternal(vscode.Uri.parse(url));
    }
}

function launchBrowser(target: BrowserProfile, url: string) {
    let cmd = "";
    let args: string[] = [];

    if (isWin) {
        if (target.browser.includes("Chrome")) { cmd = "chrome"; args = [`--profile-directory="${target.name}"`, url]; }
        else if (target.browser.includes("Edge")) { cmd = "msedge"; args = [`--profile-directory="${target.name}"`, url]; }
        else if (target.browser.includes("Brave")) { cmd = "brave"; args = [`--profile-directory="${target.name}"`, url]; }
        else if (target.browser.includes("Opera")) { cmd = "launcher"; args = [url]; } // Opera profiles harder to target via CLI
    } else if (isMac) {
        if (target.browser.includes("Chrome")) { cmd = "open"; args = ["-a", "Google Chrome", "--args", `--profile-directory="${target.name}"`, url]; }
        else if (target.browser.includes("Edge")) { cmd = "open"; args = ["-a", "Microsoft Edge", "--args", `--profile-directory="${target.name}"`, url]; }
        else if (target.browser.includes("Brave")) { cmd = "open"; args = ["-a", "Brave Browser", "--args", `--profile-directory="${target.name}"`, url]; }
    } else {
        if (target.browser.includes("Chrome")) { cmd = "google-chrome"; args = [`--profile-directory="${target.name}"`, url]; }
        else if (target.browser.includes("Edge")) { cmd = "microsoft-edge"; args = [`--profile-directory="${target.name}"`, url]; }
        else if (target.browser.includes("Brave")) { cmd = "brave-browser"; args = [`--profile-directory="${target.name}"`, url]; }
    }

    if (cmd) {
        const child = childProcess.spawn(cmd, args, { detached: true, stdio: 'ignore' });
        child.unref();
    } else {
        throw new Error("Browser not supported for auto-launch");
    }
}
