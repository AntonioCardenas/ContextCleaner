import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { getPaths, log, isWin, isMac, homeDir, getEditorPaths, outputChannel } from './utils';

async function clearJunk(targetPath: string, description: string, dryRun: boolean): Promise<void> {
    if (!fs.existsSync(targetPath)) {
        log(`Skip: ${description} (Not Found: ${targetPath})`);
        return;
    }

    try {
        const files = await fs.promises.readdir(targetPath);
        if (files.length === 0) {
            log(`Empty: ${description}`);
            return;
        }

        let size = 0;
        for (const file of files) {
            try {
                const stats = await fs.promises.stat(path.join(targetPath, file));
                size += stats.size;
            } catch (e) {
                // Ignore stat errors (perm issues)
            }
        }

        const sizeMB = (size / (1024 * 1024)).toFixed(2);
        const msg = `${description} (${targetPath}) - Found ${files.length} items (${sizeMB} MB)`;

        if (dryRun) {
            log(`[DRY RUN] ${msg}`);
        } else {
            let deletedCount = 0;
            for (const file of files) {
                try {
                    await fs.promises.rm(path.join(targetPath, file), { recursive: true, force: true });
                    deletedCount++;
                } catch (e) {
                    // Ignore locks
                }
            }
            log(`[OK] Cleaned: ${msg}. Removed ${deletedCount} items.`);
        }

    } catch (err: any) {
        log(`[ERROR] Accessing ${description}: ${err.message}`);
    }
}

export async function invokeCleaner(dryRun: boolean) {
    log(`Starting System Clean... DryRun: ${dryRun}`);
    const paths = getPaths();
    outputChannel.show();

    await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: `ContextCleaner: ${dryRun ? 'Dry Run' : 'Cleaning'}`,
        cancellable: false
    }, async (progress: vscode.Progress<{ message?: string }>) => {
        
        progress.report({ message: "Cleaning System Temp..." });
        await clearJunk(paths.temp, "Temp Files", dryRun);
        if (paths.winTemp) { await clearJunk(paths.winTemp, "OS Temp", dryRun); }
        if (paths.prefetch) { await clearJunk(paths.prefetch, "Prefetch", dryRun); }

        progress.report({ message: "Cleaning User System Directories..." });
        const userPaths = [
            // AI / Copilot Specifics
            { path: path.join(homeDir, '.copilot'), name: "GitHub Copilot CLI Config (~/.copilot)" },
            { path: path.join(homeDir, '.cache', 'github-copilot'), name: "GitHub Copilot Cache" },
            { path: path.join(homeDir, '.cache', 'huggingface'), name: "HuggingFace Cache" },
            { path: path.join(homeDir, '.cache', 'torch'), name: "PyTorch Cache" },
            
            // App Specific Globals
            { path: path.join(homeDir, '.cursor'), name: "Cursor Dotfile (~/.cursor)" },
            { path: path.join(homeDir, '.antigravity'), name: "Antigravity Global (~/.antigravity)" },
            { path: path.join(homeDir, '.gemini'), name: "Gemini Global (~/.gemini)" }
        ];

        for (const p of userPaths) {
            await clearJunk(p.path, p.name, dryRun);
        }

        progress.report({ message: "Cleaning Application Traces..." });
        
        // Dynamic Editor Detection
        const editors = getEditorPaths();
        for (const ed of editors) {
            progress.report({ message: `Checking ${ed.name}...` });
            
            // 1. Cache
            if (ed.cachePath) {
                await clearJunk(ed.cachePath, `${ed.name} Cache`, dryRun);
            }
            
            // 2. Specific Antigravity/AI Traces if known (placeholder logic)
            // Ideally we'd look for specific extension folders in .vscode/extensions too, but that's invasive.
        }

        // Legacy/Specific paths from original script (Antigravity specific)
        const tracePaths: string[] = [];
        if (isWin) {
            tracePaths.push(path.join(paths.local, 'Antigravity'));
            tracePaths.push(path.join(paths.roaming, 'Antigravity'));
            tracePaths.push(path.join(paths.local, 'JetBrains'));
        } else if (isMac) {
            tracePaths.push(path.join(homeDir, 'Library/Preferences/Antigravity'));
            tracePaths.push(path.join(homeDir, 'Library/Caches/JetBrains'));
        } else {
            tracePaths.push(path.join(homeDir, '.config/Antigravity'));
            tracePaths.push(path.join(homeDir, '.cache/JetBrains'));
        }

        for (const target of tracePaths) {
            await clearJunk(target, "App Trace", dryRun);
        }
        
        log("Cleaning Completed.");
        vscode.window.showInformationMessage(`ContextCleaner: ${dryRun ? "Dry Run" : "Cleaning"} Completed.`);
    });
}

export async function invokeClearContext(context: vscode.ExtensionContext) {
    // Explanation Modal
    const explanation = "Context Cleaning Options:\n\n" +
        "1. Current Workspace: Removes all extension data (including AI memory, edit history) for the currently open project.\n" +
        "2. All Workspaces: Wipes storage for ALL projects ever opened. This is a factory reset for extension data.\n\n" +
        "This does NOT delete your actual code files, only the IDE's metadata and cache.";
    
    const choice = await vscode.window.showQuickPick(
        [
            { label: "Clean Current Workspace Context", description: "Reset AI/Extension Memory for this project", detail: "Target: Active Workspace ID" },
            { label: "Clean All Workspaces (Factory Reset)", description: "Wipe ALL extension storage for every project", detail: "Target: workspaceStorage Root" }
        ],
        { 
            placeHolder: "Select Context Cleaning Scope",
            ignoreFocusOut: true
        }
    );

    if (!choice) {return;}

    // Confirm Action
    const confirm = await vscode.window.showWarningMessage(
        `Are you sure you want to ${choice.label}? This cannot be undone.`,
        { modal: true, detail: explanation },
        "Yes, Clean It"
    );

    if (confirm !== "Yes, Clean It") {return;}

    outputChannel.show();
    log(`Starting Context Clean: ${choice.label}`);

    // Determine Paths
    const editors = getEditorPaths();
    
    // We try to determine the current workspace storage path based on THIS extension's storageUri.
    // context.storageUri = .../User/workspaceStorage/<workspace_id>/<this_extension_id>
    // So parent dir is the Workspace Root. Grandparent is workspaceStorage root.
    
    // Note: context.storageUri can be undefined if no workspace is open.
    const currentStorageUri = context.storageUri;
    
    // Helper to clean a specific folder
    const cleanFn = async (target: string, name: string) => {
        if (target && fs.existsSync(target)) {
            await clearJunk(target, name, false);
        } else {
            log(`Skip: ${name} (Path not found)`);
        }
    };

    if (choice.label.startsWith("Clean Current")) {
        if (!currentStorageUri) {
            vscode.window.showErrorMessage("No active workspace found. Cannot clean 'Current Workspace'.");
            return;
        }
        
        // Target: .../User/workspaceStorage/<workspace_id>
        const currentWorkspaceRoot = path.dirname(currentStorageUri.fsPath);
        log(`Targeting Current Workspace: ${currentWorkspaceRoot}`);
        
        // Safety check to ensure we are actually in a workspaceStorage folder
        if (path.basename(path.dirname(currentWorkspaceRoot)) === 'workspaceStorage') {
             await cleanFn(currentWorkspaceRoot, "Current Workspace Storage");
             
             // Also clean .gemini/antigravity/brain/ from the workspace root
             const workspaceFolders = vscode.workspace.workspaceFolders;
             if (workspaceFolders && workspaceFolders.length > 0) {
                 const workspaceRoot = workspaceFolders[0].uri.fsPath;
                 const antigravityBrainPath = path.join(workspaceRoot, '.gemini', 'antigravity', 'brain');
                 await cleanFn(antigravityBrainPath, "Antigravity Brain Data");
             }
             
             vscode.window.showInformationMessage("Current Workspace Context Cleared. Reload Window to take effect.", "Reload").then((r: string | undefined) => {
                 if (r === "Reload") {vscode.commands.executeCommand("workbench.action.reloadWindow");}
             });
        } else {
            log(`[ERROR] Unsafe path detected: ${currentWorkspaceRoot}`);
            vscode.window.showErrorMessage("Could not safely determine workspace path.");
        }

    } else {
        // Clean All Workspaces
        // We iterate over all detected editors (VS Code, Cursor, etc) and clean their workspaceStorage roots.
        
        for (const ed of editors) {
            if (ed.workspaceStorage) {
                log(`Cleaning All Storage for ${ed.name}: ${ed.workspaceStorage}`);
                await cleanFn(ed.workspaceStorage, `${ed.name} Global Context`);
            }
        }
        vscode.window.showInformationMessage("All Workspace Contexts Cleared.");
    }
}

