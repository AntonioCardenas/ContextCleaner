import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { launchLine, McpServerEntry, parseMcpServers, setServerDisabled } from './core/mcpConfig';
import { existingMcpSources, McpSource } from './core/mcpSources';
import mcpRelevance from './mcpRelevance.json';
import { BACK_LABEL, getCurrentIde, getHostEnv, log, shortPath } from './utils';
import { detectWorkspaceType, ProjectType } from './workspaceDetector';

interface ServerItem extends vscode.QuickPickItem {
    source?: McpSource;
    server?: McpServerEntry;
    action?: 'back' | 'refresh';
}

const COPY_BUTTON: vscode.QuickInputButton = { iconPath: new vscode.ThemeIcon('copy'), tooltip: 'Copy launch command' };
const OPEN_BUTTON: vscode.QuickInputButton = { iconPath: new vscode.ThemeIcon('go-to-file'), tooltip: 'Open config at this server' };

/** True when a server name matches the detected project type (see mcpRelevance.json). */
function isMcpRelevant(serverName: string, projectTypes: ProjectType[]): boolean {
    const lowerName = serverName.toLowerCase();
    if (mcpRelevance.universal.some(u => lowerName.includes(u.toLowerCase()))) { return true; }
    for (const [pattern, types] of Object.entries(mcpRelevance.mcpServers)) {
        if (lowerName.includes(pattern.toLowerCase()) && types.some(t => projectTypes.includes(t as ProjectType))) { return true; }
    }
    return false;
}

function isSamePath(a: string, b: string): boolean {
    const norm = (p: string) => (process.platform === 'linux' ? path.resolve(p) : path.resolve(p).toLowerCase());
    return norm(a) === norm(b);
}

function openDocument(filePath: string): vscode.TextDocument | undefined {
    return vscode.workspace.textDocuments.find(d => isSamePath(d.fileName, filePath));
}

/** Reads a config file, preferring an open editor's unsaved text. */
async function readConfig(filePath: string): Promise<string> {
    return openDocument(filePath)?.getText() ?? fs.promises.readFile(filePath, 'utf8');
}

async function writeConfig(filePath: string, oldText: string, newText: string): Promise<void> {
    const doc = openDocument(filePath);
    if (doc) {
        const edit = new vscode.WorkspaceEdit();
        edit.replace(doc.uri, new vscode.Range(doc.positionAt(0), doc.positionAt(oldText.length)), newText);
        await vscode.workspace.applyEdit(edit);
        await doc.save();
    } else {
        await fs.promises.writeFile(filePath, newText, 'utf8');
    }
}

function sourcesFor(context: vscode.ExtensionContext): McpSource[] {
    const current = getCurrentIde(context);
    return existingMcpSources(getHostEnv(), {
        userDataDir: current.userDataDir,
        ideName: current.name,
        workspaceFolders: (vscode.workspace.workspaceFolders ?? []).map(f => ({ name: f.name, path: f.uri.fsPath })),
    });
}

async function loadServers(context: vscode.ExtensionContext): Promise<{ source: McpSource; servers: McpServerEntry[]; error?: string }[]> {
    const result = [];
    for (const source of sourcesFor(context)) {
        try {
            const parsed = parseMcpServers(await readConfig(source.path), source.containers);
            if (parsed.errors.length && parsed.servers.length === 0) {
                result.push({ source, servers: [], error: parsed.errors[0] });
            } else {
                result.push({ source, servers: parsed.servers });
            }
        } catch (e) {
            result.push({ source, servers: [], error: e instanceof Error ? e.message : String(e) });
        }
    }
    return result;
}

export async function getMcpStatus(context: vscode.ExtensionContext): Promise<{ count: number; message: string }> {
    const loaded = await loadServers(context);
    const servers = loaded.flatMap(l => l.servers);
    const active = servers.filter(s => !s.disabled).length;
    const files = loaded.filter(l => l.servers.length > 0).length;
    return {
        count: servers.length,
        message: servers.length === 0 ? 'No MCP servers found in any known config file.' : `Found ${servers.length} servers (${active} active) in ${files} config file(s).`,
    };
}

export async function invokeRefreshMcpConfig(context: vscode.ExtensionContext): Promise<void> {
    const status = await getMcpStatus(context);
    log(`[MCP] ${status.message}`);
    vscode.window.showInformationMessage(`MCP: ${status.message}`);
}

async function buildItems(context: vscode.ExtensionContext, projectTypes: ProjectType[]): Promise<ServerItem[]> {
    const items: ServerItem[] = [
        { label: BACK_LABEL, description: 'Return to the main menu', action: 'back', alwaysShow: true },
        { label: '$(refresh) Refresh', description: 'Re-read every MCP config file', action: 'refresh', alwaysShow: true },
    ];
    const known = !projectTypes.includes('unknown');
    for (const { source, servers, error } of await loadServers(context)) {
        items.push({ label: `${source.label}${source.toggleable ? '' : ' (read-only)'}`, kind: vscode.QuickPickItemKind.Separator });
        if (error) {
            items.push({ label: `$(warning) Could not read ${path.basename(source.path)}`, description: error, detail: shortPath(source.path), source });
            continue;
        }
        if (servers.length === 0) {
            items.push({ label: 'No servers configured', detail: shortPath(source.path), source });
            continue;
        }
        for (const server of servers) {
            const state = server.disabled ? '$(circle-slash) off' : '$(pass) on';
            const relevant = known && isMcpRelevant(server.name, projectTypes) ? ' | relevant to this project' : '';
            items.push({
                label: server.name,
                description: `${state} | ${server.transport}${relevant}`,
                detail: launchLine(server),
                source,
                server,
                buttons: server.transport === 'stdio' ? [COPY_BUTTON, OPEN_BUTTON] : [OPEN_BUTTON],
            });
        }
    }
    return items;
}

async function openAtServer(source: McpSource, server?: McpServerEntry): Promise<void> {
    const doc = await vscode.workspace.openTextDocument(source.path);
    const editor = await vscode.window.showTextDocument(doc);
    if (server) {
        const pos = doc.positionAt(server.offset);
        editor.selection = new vscode.Selection(pos, pos);
        editor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenter);
    }
}

export async function invokeMcpInspector(context: vscode.ExtensionContext): Promise<void> {
    const workspace = await detectWorkspaceType();
    log(`[MCP] Project type(s): ${workspace.types.join(', ')}`);

    const picker = vscode.window.createQuickPick<ServerItem>();
    picker.title = 'MCP Inspector';
    picker.placeholder = 'Select a server to turn it on or off (where the tool supports it), or to open its config';
    picker.matchOnDescription = true;
    picker.matchOnDetail = true;
    picker.busy = true;
    picker.show();

    const reload = async () => {
        picker.busy = true;
        picker.items = await buildItems(context, workspace.types);
        picker.busy = false;
    };
    await reload();

    picker.onDidTriggerItemButton(async e => {
        const { server, source } = e.item;
        if (!server || !source) { return; }
        if (e.button === COPY_BUTTON) {
            await vscode.env.clipboard.writeText(launchLine(server));
            vscode.window.showInformationMessage(`Copied the launch command for ${server.name}.`);
        } else {
            picker.hide();
            await openAtServer(source, server);
        }
    });

    picker.onDidAccept(async () => {
        const item = picker.selectedItems[0];
        if (!item) { return; }
        if (item.action === 'back') {
            picker.hide();
            await vscode.commands.executeCommand('contextcleaner.mainMenu');
            return;
        }
        if (item.action === 'refresh') {
            await reload();
            return;
        }
        if (!item.source) { return; }
        if (!item.server || !item.source.toggleable) {
            picker.hide();
            await openAtServer(item.source, item.server);
            return;
        }
        try {
            const text = await readConfig(item.source.path);
            const updated = setServerDisabled(text, item.server.keyPath, !item.server.disabled);
            await writeConfig(item.source.path, text, updated);
            log(`[MCP] ${item.server.disabled ? 'Enabled' : 'Disabled'} ${item.server.name} in ${item.source.path}`);
            vscode.window.setStatusBarMessage(`MCP: ${item.server.name} turned ${item.server.disabled ? 'on' : 'off'}`, 4000);
            await reload();
        } catch (e) {
            const message = e instanceof Error ? e.message : String(e);
            log(`[MCP] Failed to update ${item.source.path}: ${message}`);
            vscode.window.showErrorMessage(`Could not update ${path.basename(item.source.path)}: ${message}`);
        }
    });

    picker.onDidHide(() => picker.dispose());
}
