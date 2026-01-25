import * as vscode from 'vscode';
import * as child_process from 'child_process';
import * as util from 'util';
import { log, isWin, isMac, isLinux } from './utils';

const exec = util.promisify(child_process.exec);

export async function invokeNetworkTools() {
    const action = await vscode.window.showQuickPick(
        ["Full System Analysis", "Reset Network"],
        { placeHolder: "Select Network Tool" }
    );

    if (action === "Full System Analysis") {
        await testSystemAnalysis();
    } else if (action === "Reset Network") {
        await invokeNetworkReset();
    }
}

async function testSystemAnalysis() {
    log("Starting System Analysis...");
    const googleEndpoints = {
        "Google Search": "https://www.google.com",
        "Google Identity": "https://accounts.google.com",
        "Gemini AI API": "https://generativelanguage.googleapis.com",
        "Google AI Studio": "https://ai.google.dev",
        "Google Cloud Platform": "https://cloud.google.com",
        "Colab": "https://colab.research.google.com"
    };

    const agEndpoints = {
        "VSCode Marketplace": "https://marketplace.visualstudio.com",
        "OpenVSX Registry": "https://open-vsx.org",
        "Github API": "https://api.github.com"
    };

    await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: "Running System Analysis...",
        cancellable: true
    }, async (progress) => {
        
        log("--- Google Services ---");
        for (const [name, url] of Object.entries(googleEndpoints)) {
            progress.report({ message: `Testing ${name}...` });
            await checkUrl(name, url);
        }

        log("--- Antigravity Dependencies ---");
        for (const [name, url] of Object.entries(agEndpoints)) {
            progress.report({ message: `Testing ${name}...` });
            await checkUrl(name, url);
        }
    });
    
    vscode.window.showInformationMessage("Analysis Complete. Check Output Channel.");
}

async function checkUrl(name: string, url: string) {
    try {
        const start = Date.now();
        const response = await fetch(url, { method: 'HEAD' });
        const latency = Date.now() - start;
        if (response.ok) {
            log(`[OK] ${name} - ${latency}ms`);
        } else {
            log(`[WARN] ${name} - Status: ${response.status}`);
        }
    } catch (e: any) {
        log(`[FAIL] ${name} - ${e.message}`);
    }
}

async function invokeNetworkReset() {
    const confirm = await vscode.window.showWarningMessage(
        "This will reset your network adapters and DNS settings. You may lose internet connection briefly. Continue?",
        "Yes", "No"
    );

    if (confirm !== "Yes") return;

    try {
        if (isWin) {
            log("Flushing DNS...");
            await exec("ipconfig /flushdns");
            log("Resetting Winsock...");
            // These require admin. VS Code might not have it.
            // We can try to run them, but we might need 'sudo' equivalent logic if not elevated.
            // Basic 'exec' runs in the context of VS Code.
            await exec("netsh winsock reset catalog");
            log("Resetting TCP/IP...");
            await exec("netsh int ip reset");
        } else if (isMac) {
            log("Flushing DNS (macOS)...");
            await exec("sudo killall -HUP mDNSResponder"); 
            // This will prompt for password in the terminal if run interactively, 
            // but here it might fail or hang.
            // VS Code extensions spawning sudo is problematic.
            vscode.window.showInformationMessage("MacOS DNS flush requires sudo. Run 'sudo killall -HUP mDNSResponder' in terminal.");
            return;
        } else if (isLinux) {
             log("Flushing DNS (Linux)...");
             try {
                await exec("resolvectl flush-caches");
             } catch {
                await exec("systemd-resolve --flush-caches"); 
             }
        }
        
        log("Network Reset Commands Executed.");
        vscode.window.showInformationMessage("Network Reset steps executed. Restart your computer if issues persist.");

    } catch (e: any) {
        log(`Network Reset Error: ${e.message}`);
        vscode.window.showErrorMessage(`Network Reset Failed: ${e.message}`);
    }
}
