import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { getPaths, log, isWin, isMac, homeDir, getEditorPaths, outputChannel, getCurrentIde } from './utils';

async function clearJunk(targetPath: string, description: string, dryRun: boolean, exclude: string[] = []): Promise<void> {
    if (!fs.existsSync(targetPath)) {
        log(`Skip: ${description} (Not Found: ${targetPath})`);
        return;
    }

    try {
        let files = await fs.promises.readdir(targetPath);
        if (exclude.length > 0) {
            const originalCount = files.length;
            files = files.filter(f => !exclude.includes(f));
            if (files.length < originalCount && dryRun) {
                log(`[Filter] Excluded ${originalCount - files.length} protected items from ${description}`);
            }
        }

        if (files.length === 0) {
            if (dryRun && exclude.length > 0) {
                 log(`[DRY RUN] ${description} - No cleanable items found (Protected: ${exclude.join(', ')})`);
            } else {
                 log(`Empty: ${description}`);
            }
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
            return;
        }

        // Safety Guard
        if (dryRun) {
            log(`[CRITICAL ERROR] Dry Run flag is true but reached deletion block. Aborting ${description}.`);
            return;
        }

        const confirmLog = `[DELETING] ${msg}`;
        log(confirmLog);

        let deletedCount = 0;
        for (const file of files) {
            try {
                await fs.promises.rm(path.join(targetPath, file), { recursive: true, force: true });
                deletedCount++;
            } catch (e) {
                // Ignore locks
            }
        }
        log(`[OK] Cleaned: ${description}. Removed ${deletedCount} items.`);

    } catch (err: any) {
        log(`[ERROR] Accessing ${description}: ${err.message}`);
    }
}

export async function invokeCleaner(dryRun: boolean, scope: 'current' | 'all' = 'all') {
    const currentIde = getCurrentIde().toLowerCase();
    
    // Determine target name for UI
    let scopeName = "All Tools";
    if (scope === 'current') {
        if (currentIde.includes("cursor")) { scopeName = "Cursor"; }
        else if (currentIde.includes("antigravity")) { scopeName = "Antigravity"; } // Unlikely to run extensions
        else if (currentIde.includes("vscode") || currentIde.includes("code")) { scopeName = "VS Code"; }
        else { scopeName = currentIde; }
    }

    log(`Starting System Clean... DryRun: ${dryRun}, Scope: ${scope} (${scopeName})`);
    const paths = getPaths();
    outputChannel.show();

    await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: `Context Cleaner: ${dryRun ? 'Previewing Cleanup' : 'Cleaning'} ${scopeName}`,
        cancellable: false
    }, async (progress: vscode.Progress<{ message?: string }>) => {
        
        // 1. System Temp (Only mostly relevant if 'all' or specific request, but harmless to do always usually. 
        // We will skip strict system temp if scoped to just "Current IDE" to be precise, 
        // UNLESS it's VSCode which uses Temp heavily. Let's keep it safe and optional?)
        // User requested "just clean that ide". So let's skip general OS temp if scope is current.
        
        if (scope === 'all') {
            progress.report({ message: "Cleaning System Temp..." });
            await clearJunk(paths.temp, "Temp Files", dryRun);
            if (paths.winTemp) { await clearJunk(paths.winTemp, "OS Temp", dryRun); }
            if (paths.prefetch) { await clearJunk(paths.prefetch, "Prefetch", dryRun); }
        }

        progress.report({ message: "Cleaning User System Directories..." });
        const userPaths = [
            // AI / Copilot Specifics
            { 
                path: path.join(homeDir, '.copilot'), 
                name: "GitHub Copilot CLI Config (~/.copilot)",
                tags: ['vscode', 'cursor', 'copilot'] // Relevant for
            },
            { 
                path: path.join(homeDir, '.cache', 'github-copilot'), 
                name: "GitHub Copilot Cache", 
                tags: ['vscode', 'cursor', 'copilot']
            },
            { 
                path: path.join(homeDir, '.cache', 'huggingface'), 
                name: "HuggingFace Cache",
                tags: ['all'] 
            },
            { 
                path: path.join(homeDir, '.cache', 'torch'), 
                name: "PyTorch Cache",
                tags: ['all']
            },
            
            // App Specific Globals
            { 
                 path: path.join(homeDir, '.cursor'), 
                name: "Cursor Dotfile (~/.cursor)",
                exclude: ["extensions"],
                tags: ['cursor']
            },
            { 
                path: path.join(homeDir, '.antigravity'), 
                name: "Antigravity Global (~/.antigravity)",
                exclude: ["knowledge", "mcp_config.json", "mcp.json", "user_settings.json", "user_settings", "installation_id", "extensions"],
                tags: ['antigravity', 'gemini']
            },
            { 
                path: path.join(homeDir, '.gemini'), 
                name: "Gemini Global (~/.gemini)",
                tags: ['antigravity', 'gemini']
            }
        ];

        for (const p of userPaths) {
            // Check relevance
            let isRelevant = true;
            if (scope === 'current') {
                isRelevant = false;
                // If the path tags match the current IDE
                if (currentIde.includes("cursor") && p.tags.includes('cursor')) { isRelevant = true; }
                else if ((currentIde.includes("code") || currentIde.includes("vscode")) && p.tags.includes('vscode')) { isRelevant = true; }
                // Antigravity check (unlikely inside extension but logical)
                else if (currentIde.includes("antigravity")) { 
                    if (p.tags.includes('antigravity') || p.tags.includes('gemini')) { isRelevant = true; }
                }
            }

            if (isRelevant) {
                // @ts-ignore
                await clearJunk(p.path, p.name, dryRun, p.exclude);
            }
        }

        progress.report({ message: "Cleaning Application Traces..." });
        
        // Dynamic Editor Detection
        const editors = getEditorPaths();
        for (const ed of editors) {
            // Filter by Scope
            if (scope === 'current') {
                const edName = ed.name.toLowerCase();
                // Match exact IDE names
                if (currentIde.includes("cursor") && edName !== 'cursor') { continue; }
                if (currentIde.includes("windsurf") && edName !== 'windsurf') { continue; }
                // VS Code matches 'vscode', 'code', 'visual studio code'
                if ((currentIde.includes("code") || currentIde.includes("vscode")) && !edName.includes("vscode") && !edName.includes("code") && !edName.includes("vscodium")) {
                    continue;
                }
            }

            progress.report({ message: `Checking ${ed.name}...` });
            
            // 1. Cache
            if (ed.cachePath) {
                await clearJunk(ed.cachePath, `${ed.name} Cache`, dryRun);
            }
        }

        // Legacy Antigravity specific cleaning (Manual overrides)
        // If we are "Current" and it's NOT Antigravity/Gemini (unlikely to be identified as such via extension), skip.
        // Actually, if the user considers "Antigravity stuff" to be cleaned via VS Code extension, maybe we should ask?
        // But the prompt says "if antigravity clean just gemini antigravity stuff".
        // Use best effort logic.
        const shouldCleanAntigravity = scope === 'all' || currentIde.includes('antigravity');
        const shouldCleanJetBrains = scope === 'all'; // JetBrains never runs this extension directly.

        const tracePaths: { path: string, desc: string }[] = [];
        
        if (shouldCleanAntigravity) {
            if (isWin) {
                tracePaths.push({ path: path.join(paths.local, 'Antigravity'), desc: "Antigravity Trace" });
                tracePaths.push({ path: path.join(paths.roaming, 'Antigravity'), desc: "Antigravity Roaming" });
            } else if (isMac) {
                tracePaths.push({ path: path.join(homeDir, 'Library/Preferences/Antigravity'), desc: "Antigravity Prefs" });
                tracePaths.push({ path: path.join(homeDir, '.config/Antigravity'), desc: "Antigravity Config" });
            } else {
                tracePaths.push({ path: path.join(homeDir, '.config/Antigravity'), desc: "Antigravity Config" });
            }
        }

        if (shouldCleanJetBrains) {
             if (isWin) {
                tracePaths.push({ path: path.join(paths.local, 'JetBrains'), desc: "JetBrains Trace" });
            } else if (isMac) {
                tracePaths.push({ path: path.join(homeDir, 'Library/Caches/JetBrains'), desc: "JetBrains Cache" });
            } else {
                 tracePaths.push({ path: path.join(homeDir, '.cache/JetBrains'), desc: "JetBrains Cache" });
            }
        }

        for (const target of tracePaths) {
            await clearJunk(target.path, target.desc, dryRun);
        }
        
        log("Cleaning Completed.");
        vscode.window.showInformationMessage(`Context Cleaner: ${dryRun ? "Dry Run" : "Cleaning"} (${scopeName}) Completed.`);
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
            { label: "Clean All Workspaces (Factory Reset)", description: "Wipe ALL extension storage for every project", detail: "Target: workspaceStorage Root" },
            { label: "$(arrow-left) Back", description: "Return to Main Menu" }
        ],
        { 
            placeHolder: "Select Context Cleaning Scope",
            ignoreFocusOut: true
        }
    );

    if (!choice) {return;}
    if (choice.label === "$(arrow-left) Back") {
        vscode.commands.executeCommand("contextcleaner.mainMenu");
        return;
    }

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

