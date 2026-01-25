import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { isWin, isMac, homeDir, log, outputChannel } from './utils';

interface McpServerConfig {
    command: string;
    args: string[];
    env?: { [key: string]: string };
}

interface McpConfig {
    mcpServers: { [key: string]: McpServerConfig };
}

export async function invokeMcpInspector() {
    outputChannel.show();
    log("Inspecting MCP Configurations...");

    const configs: { name: string, path: string }[] = [];
    
    // 1. Claude Desktop Config
    const claudePath = isWin ? path.join(process.env.APPDATA || '', 'Claude', 'claude_desktop_config.json') :
                       isMac ? path.join(homeDir, 'Library/Application Support/Claude/claude_desktop_config.json') :
                       null; // Linux TBD

    if (claudePath && fs.existsSync(claudePath)) {
        configs.push({ name: "Claude Desktop", path: claudePath });
    }

    // 2. VS Code Settings (User) - rough check for `mcpServers` key if it existed in settings.json
    // This is harder to parse directly from the settings file without JSONC parser, relying on VS Code API if possible or user settings path.
    // For now, let's just inspect the Claude one which is the standard "registry".
    
    if (configs.length === 0) {
        vscode.window.showInformationMessage("No standard MCP configuration files found (checked Claude Desktop).");
        return;
    }

    const items: vscode.QuickPickItem[] = [];

    for (const c of configs) {
        try {
            const content = await fs.promises.readFile(c.path, 'utf8');
            const json = JSON.parse(content) as McpConfig;
            
            if (json.mcpServers) {
                for (const [serverName, config] of Object.entries(json.mcpServers)) {
                    items.push({
                        label: `$(server) ${serverName}`,
                        description: c.name,
                        detail: `${config.command} ${config.args.join(' ')}`
                    });
                }
            }
        } catch (e: any) {
            log(`Error reading ${c.name}: ${e.message}`);
        }
    }

    if (items.length === 0) {
        vscode.window.showInformationMessage("No active MCP servers found in configurations.");
        return;
    }

    vscode.window.showQuickPick(items, {
        placeHolder: "Active MCP Servers (Select to copy command)",
        matchOnDetail: true
    }).then(selected => {
        if (selected && selected.detail) {
            vscode.env.clipboard.writeText(selected.detail);
            vscode.window.showInformationMessage(`Copied command for ${selected.label}`);
        }
    });

    log(`Found ${items.length} MCP servers.`);
}
