import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { homeDir, log, outputChannel } from './utils';

const BROWSER_RECORDINGS_PATH = path.join(homeDir, '.gemini', 'antigravity', 'browser_recordings');
const CONFIG_KEY_SCHEDULE = 'contextcleaner.browserRecordingSchedule'; // 'daily' | 'weekly' | 'off'
const CONFIG_KEY_LAST_RUN = 'contextcleaner.lastBrowserRecordingClean';

export async function invokeBrowserRecordingsManager(context: vscode.ExtensionContext) {
    const choice = await vscode.window.showQuickPick([
        { label: "Delete All Recordings", description: "Delete all browser recordings", detail: BROWSER_RECORDINGS_PATH },
        { label: "Delete Previous Recordings", description: "Keep only today's recordings" },
        { label: "Schedule Periodic Deletion", description: "Setup auto-deletion frequency" },
        { label: "$(arrow-left) Back", description: "Return to Main Menu" }
    ], {
        placeHolder: "Browser Recordings Management"
    });

    if (!choice) {return;}
    if (choice.label === "$(arrow-left) Back") {
        vscode.commands.executeCommand("contextcleaner.mainMenu");
        return;
    }

    if (choice.label === "Delete All Recordings") {
        const confirm = await vscode.window.showWarningMessage(
            "Are you sure you want to delete ALL browser recordings?",
            { modal: true },
            "Yes, Delete All"
        );
        if (confirm === "Yes, Delete All") {
            await deleteRecordings(true);
        }
    } else if (choice.label === "Delete Previous Recordings") {
        await deleteRecordings(false);
    } else if (choice.label === "Schedule Periodic Deletion") {
        await configureSchedule(context);
    }
}

async function deleteRecordings(deleteAll: boolean) {
    if (!fs.existsSync(BROWSER_RECORDINGS_PATH)) {
        vscode.window.showInformationMessage(`No recordings found at ${BROWSER_RECORDINGS_PATH}`);
        return;
    }

    const files = await fs.promises.readdir(BROWSER_RECORDINGS_PATH);
    if (files.length === 0) {
        vscode.window.showInformationMessage("Directory is empty.");
        return;
    }

    let deletedCount = 0;
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0]; // YYYY-MM-DD

    outputChannel.show();
    log(`Starting Browser Recording Clean... Mode: ${deleteAll ? 'All' : 'Previous'}`);

    for (const file of files) {
        const filePath = path.join(BROWSER_RECORDINGS_PATH, file);
        try {
            const stats = await fs.promises.stat(filePath);
            
            let shouldDelete = false;
            if (deleteAll) {
                shouldDelete = true;
            } else {
                // Delete if NOT modified today
                const modifiedDate = stats.mtime;
                const modifiedStr = modifiedDate.toISOString().split('T')[0];
                if (modifiedStr !== todayStr) {
                    shouldDelete = true;
                }
            }

            if (shouldDelete) {
                await fs.promises.rm(filePath, { recursive: true, force: true });
                deletedCount++;
                log(`Deleted: ${file}`);
            }
        } catch (e: any) {
            log(`Error deleting ${file}: ${e.message}`);
        }
    }

    vscode.window.showInformationMessage(`Cleaned ${deletedCount} recordings.`);
}

async function configureSchedule(context: vscode.ExtensionContext) {
    const currentSchedule = context.globalState.get<string>(CONFIG_KEY_SCHEDULE, 'off');
    
    const choice = await vscode.window.showQuickPick([
         { label: "Daily", description: "Auto-delete previous recordings once a day", picked: currentSchedule === 'daily' },
        { label: "Weekly", description: "Auto-delete previous recordings once a week", picked: currentSchedule === 'weekly' },
        { label: "Off", description: "Disable auto-deletion", picked: currentSchedule === 'off' },
        { label: "$(arrow-left) Back", description: "Return to Browser Recordings" }
    ], {
        placeHolder: `Current Schedule: ${currentSchedule}`
    });

    if (choice) {
        if (choice.label === "$(arrow-left) Back") {
            await invokeBrowserRecordingsManager(context);
            return;
        }

        const value = choice.label.toLowerCase();
        await context.globalState.update(CONFIG_KEY_SCHEDULE, value);
        vscode.window.showInformationMessage(`Schedule set to: ${choice.label}`);
        
        // If turned on, check immediately if we should run
        if (value !== 'off') {
            await checkScheduledBrowserRecordingClean(context);
        }
    }
}

export async function checkScheduledBrowserRecordingClean(context: vscode.ExtensionContext) {
    const schedule = context.globalState.get<string>(CONFIG_KEY_SCHEDULE, 'off');
    if (schedule === 'off') {return;}

    const lastRun = context.globalState.get<number>(CONFIG_KEY_LAST_RUN, 0);
    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;
    
    let shouldRun = false;
    if (schedule === 'daily' && now - lastRun > oneDay) {
        shouldRun = true;
    } else if (schedule === 'weekly' && now - lastRun > 7 * oneDay) {
        shouldRun = true;
    }

    if (shouldRun) {
        log("Running scheduled browser recording cleanup...");
        // Auto-clean previous recordings (keeping today's)
        await deleteRecordings(false); 
        await context.globalState.update(CONFIG_KEY_LAST_RUN, now);
    }
}
