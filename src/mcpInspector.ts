import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { isWin, isMac, homeDir, log, getCurrentIde } from './utils';
import { detectWorkspaceType, ProjectType } from './workspaceDetector';
import mcpRelevance from './mcpRelevance.json';

interface McpServerConfig {
    command: string;
    args: string[];
    env?: { [key: string]: string };
    disabled?: boolean;
    disabledTools?: string[];
}

interface McpConfig {
    mcpServers: { [key: string]: McpServerConfig };
}

interface McpQuickPickItem extends vscode.QuickPickItem {
    isRelevant: boolean;
    serverName: string;
    sourcePath: string;
    sourceName: string;
    isDisabled: boolean;
}

/**
 * Check if an MCP server name is relevant to the given project types.
 */
function isMcpRelevant(serverName: string, projectTypes: ProjectType[]): boolean {
    const lowerName = serverName.toLowerCase();
    
    // Check universal MCPs first (always relevant)
    for (const universal of mcpRelevance.universal) {
        if (lowerName.includes(universal.toLowerCase())) {
            return true;
        }
    }
    
    // Check project-specific MCPs
    for (const [mcpPattern, relevantTypes] of Object.entries(mcpRelevance.mcpServers)) {
        if (lowerName.includes(mcpPattern.toLowerCase())) {
            // Check if any of the MCP's relevant types match the project types
            for (const relevantType of relevantTypes) {
                if (projectTypes.includes(relevantType as ProjectType)) {
                    return true;
                }
            }
        }
    }
    
    // If project type is unknown, all MCPs are considered relevant
    if (projectTypes.includes('unknown')) {
        return true;
    }
    
    return false;
}

/**
 * Helper to normalize paths for comparison
 */
function isSamePath(p1: string, p2: string): boolean {
    // Simple normalization for now, can use vscode.Uri for robustness if needed
    return path.resolve(p1) === path.resolve(p2);
}

/**
 * Read config content, prioritizing open (possibly dirty) documents in VS Code
 */
async function readConfigContent(filePath: string): Promise<string> {
    const doc = vscode.workspace.textDocuments.find(d => isSamePath(d.fileName, filePath));
    if (doc) {
        // Return the text from the editor (includes unsaved changes)
        return doc.getText();
    }
    // Fallback to reading from disk
    return await fs.promises.readFile(filePath, 'utf8');
}

/**
 * Get the list of MCP config files relevant to the current IDE
 */
async function getTargetMcpConfigs(): Promise<{ name: string, path: string }[]> {
    const configs: { name: string, path: string }[] = [];
    const currentIde = getCurrentIde().toLowerCase();
    
    // Check for "Code" (VS Code, VSCodium, etc)
    const isVSCode = currentIde.includes("code") || currentIde.includes("codium");
    const isCursor = currentIde.includes("cursor");
    const isWindsurf = currentIde.includes("windsurf");
    const isAntigravity = currentIde.includes("antigravity");
    const isJetBrains = currentIde.includes("jetbrains") || currentIde.includes("intellij") || currentIde.includes("webstorm");

    // 1. VS Code MCP settings
    if (isVSCode || isCursor) { // Cursor also often respects/uses VS Code extensions
        const vscodeSettingsPath = path.join(homeDir, '.vscode', 'mcp.json');
        if (fs.existsSync(vscodeSettingsPath)) {
            configs.push({ name: "Global MCP Settings", path: vscodeSettingsPath });
        }
        
        // Check Workspace Specific MCP config (Root of workspace/.vscode/mcp.json)
        // This allows per-project MCP settings
        if (vscode.workspace.workspaceFolders) {
            for (const folder of vscode.workspace.workspaceFolders) {
                const workspaceMcp = path.join(folder.uri.fsPath, '.vscode', 'mcp.json');
                if (fs.existsSync(workspaceMcp)) {
                    configs.push({ name: `Workspace (${folder.name})`, path: workspaceMcp });
                }
            }
        }
    }

    // 2. Cursor IDE Config
    if (isCursor) {
        const cursorPath = path.join(homeDir, '.cursor', 'mcp.json');
        if (fs.existsSync(cursorPath)) {
            configs.push({ name: "Cursor Global", path: cursorPath });
        }
    }

    // 3. Antigravity / Gemini CLI Config
    // If running inside Antigravity or explicitly requested, or maybe strictly "current IDE"
    // If the IDE IS Antigravity, we show it. 
    if (isAntigravity) {
        const antigravityPath = path.join(homeDir, '.gemini', 'antigravity', 'mcp_config.json');
        if (fs.existsSync(antigravityPath)) {
            configs.push({ name: "Antigravity (Gemini)", path: antigravityPath });
        }
    }

    // 4. JetBrains
    if (isJetBrains) {
         const jetbrainsConfigDir = isMac 
            ? path.join(homeDir, 'Library', 'Application Support', 'JetBrains')
            : isWin 
                ? path.join(process.env.APPDATA || '', 'JetBrains')
                : path.join(homeDir, '.config', 'JetBrains');
        
        if (fs.existsSync(jetbrainsConfigDir)) {
            try {
                const jetbrainsDirs = await fs.promises.readdir(jetbrainsConfigDir);
                for (const dir of jetbrainsDirs) {
                    const mcpConfigPath = path.join(jetbrainsConfigDir, dir, 'options', 'mcp.json');
                    if (fs.existsSync(mcpConfigPath)) {
                        configs.push({ name: `JetBrains (${dir})`, path: mcpConfigPath });
                    }
                }
            } catch (e) {}
        }
    }

    return configs;
}

export async function getMcpStatus(): Promise<{ count: number, message: string }> {
    try {
        const configs = await getTargetMcpConfigs();

        if (configs.length === 0) {
            return { count: 0, message: "No MCP configurations found for current IDE." };
        }

        let totalServers = 0;
        let activeServers = 0;

        for (const c of configs) {
            try {
                const content = await readConfigContent(c.path);
                const json = JSON.parse(content) as McpConfig;
                if (json.mcpServers) {
                    const servers = Object.values(json.mcpServers);
                    totalServers += servers.length;
                    activeServers += servers.filter(s => !s.disabled).length;
                }
            } catch (e) {
                // Ignore parse errors for status check
            }
        }

        return { 
            count: totalServers, 
            message: `Found ${totalServers} servers (${activeServers} active) in ${configs.length} file(s).` 
        };

    } catch (error: any) {
        return { count: 0, message: error.message };
    }
}

export async function invokeRefreshMcpConfig() {
    const status = await getMcpStatus();
    log(`[Refresh] ${status.message}`);
    vscode.window.showInformationMessage(`MCP Refresh: ${status.message}`);
}

export async function invokeMcpInspector() {
    // outputChannel.show(); // Removed to prevent blinking
    log("Inspecting MCP Configurations...");
    
    try {
        // Detect workspace type
        const workspaceInfo = await detectWorkspaceType();
        log(`Detected project type(s): ${workspaceInfo.types.join(', ')}`);
        
        const configs = await getTargetMcpConfigs();
        
        if (configs.length === 0) {
            log("No MCP configuration files found for Current IDE.");
            vscode.window.showInformationMessage("No MCP configuration files found for this IDE.");
            return;
        }

        log(`Found ${configs.length} configuration file(s) to check.`);

        const relevantItems: McpQuickPickItem[] = [];
        const otherItems: McpQuickPickItem[] = [];

        for (const c of configs) {
            try {
                const content = await readConfigContent(c.path);
                const json = JSON.parse(content) as McpConfig;
                
                if (json.mcpServers) {
                    for (const [serverName, config] of Object.entries(json.mcpServers)) {
                        const isRelevant = isMcpRelevant(serverName, workspaceInfo.types);
                        const isDisabled = config.disabled === true;
                        const statusIcon = isDisabled ? '$(circle-slash)' : '$(check)';
                        const statusText = isDisabled ? '[Disabled]' : '[Active]';
                        
                        const item: McpQuickPickItem = {
                            label: `${statusIcon} ${serverName}`,
                            description: `${statusText} • ${c.name}`,
                            detail: `${config.command} ${config.args.join(' ')}`,
                            isRelevant,
                            serverName,
                            sourcePath: c.path,
                            sourceName: c.name,
                            isDisabled,
                            picked: !isDisabled // Pre-select active MCPs
                        };
                        
                        if (isRelevant) {
                            relevantItems.push(item);
                        } else {
                            otherItems.push(item);
                        }
                    }
                }
            } catch (e: any) {
                log(`Error reading ${c.name}: ${e.message}`);
            }
        }

        // Combine with separators
        const allItems: (McpQuickPickItem | vscode.QuickPickItem)[] = [];
        
        if (relevantItems.length > 0) {
            allItems.push({ 
                label: `$(star) Relevant for ${workspaceInfo.types.join(', ')}`, 
                kind: vscode.QuickPickItemKind.Separator 
            } as vscode.QuickPickItem);
            allItems.push(...relevantItems);
        }
        
        if (otherItems.length > 0) {
            allItems.push({ 
                label: '$(circle-slash) Other MCPs', 
                kind: vscode.QuickPickItemKind.Separator 
            } as vscode.QuickPickItem);
            allItems.push(...otherItems);
        }

        if (allItems.length === 0) {
            log("No active MCP servers found in any configuration.");
            vscode.window.showInformationMessage("No active MCP servers found in configurations.");
            return;
        }

        const selectedItems = await vscode.window.showQuickPick(allItems, {
            placeHolder: `Select active MCP Servers (${relevantItems.length} relevant, ${otherItems.length} other)`,
            matchOnDetail: true,
            canPickMany: true
        });

        if (selectedItems) {
            // Calculate changes
            const itemsToEnable: McpQuickPickItem[] = [];
            const itemsToDisable: McpQuickPickItem[] = [];

            // Helper to check if an item is in the selected list
            const isSelected = (item: McpQuickPickItem) => selectedItems.some(s => 
                'serverName' in s && s.serverName === item.serverName && 
                'sourcePath' in s && s.sourcePath === item.sourcePath
            );

            // Check all items found
            const allInspectableItems = [...relevantItems, ...otherItems];
            
            for (const item of allInspectableItems) {
                const selected = isSelected(item);
                if (selected && item.isDisabled) {
                    // Was disabled, now selected -> Enable
                    itemsToEnable.push(item);
                } else if (!selected && !item.isDisabled) {
                    // Was enabled (not disabled), now not selected -> Disable
                    itemsToDisable.push(item);
                }
            }

            if (itemsToEnable.length === 0 && itemsToDisable.length === 0) {
                return;
            }

            await saveMcpStates(itemsToEnable, itemsToDisable);
            
            // Notify user
            const messages: string[] = [];
            if (itemsToEnable.length > 0) {
                messages.push(`Enabled ${itemsToEnable.length} servers`);
            }
            if (itemsToDisable.length > 0) {
                messages.push(`Disabled ${itemsToDisable.length} servers`);
            }
            vscode.window.showInformationMessage(`MCP Config Updated: ${messages.join(', ')}`);
            
            // Re-open to show updated state
            invokeMcpInspector();
        }
    } catch (error: any) {
        log(`Error during inspection: ${error.message}`);
        vscode.window.showErrorMessage(`MCP Inspector Error: ${error.message}`);
    }
}

async function saveMcpStates(toEnable: McpQuickPickItem[], toDisable: McpQuickPickItem[]) {
    // Group updates by file path to minimize IO
    const updatesByFile = new Map<string, Map<string, boolean>>();

    const addUpdate = (item: McpQuickPickItem, enable: boolean) => {
        if (!updatesByFile.has(item.sourcePath)) {
            updatesByFile.set(item.sourcePath, new Map());
        }
        updatesByFile.get(item.sourcePath)!.set(item.serverName, enable);
    };

    toEnable.forEach(item => addUpdate(item, true));
    toDisable.forEach(item => addUpdate(item, false));

    for (const [filePath, updates] of updatesByFile) {
        try {
            // Check for open document to respect dirty state and ensure immediate update
            const doc = vscode.workspace.textDocuments.find(d => isSamePath(d.fileName, filePath));
            
            let content: string;
            if (doc) {
                content = doc.getText();
            } else {
                content = await fs.promises.readFile(filePath, 'utf8');
            }

            const config = JSON.parse(content) as McpConfig;
            let modified = false;

            if (config.mcpServers) {
                for (const [serverName, enable] of updates) {
                    if (config.mcpServers[serverName]) {
                        if (enable) {
                            if (config.mcpServers[serverName].disabled) {
                                delete config.mcpServers[serverName].disabled;
                                modified = true;
                            }
                        } else {
                            if (!config.mcpServers[serverName].disabled) {
                                config.mcpServers[serverName].disabled = true;
                                modified = true;
                            }
                        }
                    }
                }
            }

            if (modified) {
                const newContent = JSON.stringify(config, null, 2);
                
                if (doc) {
                    const edit = new vscode.WorkspaceEdit();
                    const fullRange = new vscode.Range(
                        doc.positionAt(0),
                        doc.positionAt(content.length)
                    );
                    edit.replace(doc.uri, fullRange, newContent);
                    await vscode.workspace.applyEdit(edit);
                    await doc.save();
                } else {
                    await fs.promises.writeFile(filePath, newContent, 'utf8');
                }
                log(`Updated ${filePath}`);
            }
        } catch (e: any) {
            log(`Failed to update ${filePath}: ${e.message}`);
            vscode.window.showErrorMessage(`Failed to update settings file: ${e.message}`);
        }
    }
}


