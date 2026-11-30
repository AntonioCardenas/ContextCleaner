// Every MCP config file Context Cleaner knows how to read.
import * as path from 'path';
import { JSONPath } from 'jsonc-parser';
import { HostEnv } from './env';
import { isFile } from './ides';

export interface McpSource {
    /** Tool that owns the file, for grouping. */
    tool: string;
    label: string;
    path: string;
    containers: JSONPath[];
    /** True when the owning tool honors a "disabled": true flag on a server. */
    toggleable: boolean;
}

export interface McpSourceOptions {
    userDataDir?: string;
    ideName?: string;
    workspaceFolders: { name: string; path: string }[];
}

export function candidateMcpSources(env: HostEnv, opts: McpSourceOptions): McpSource[] {
    const home = env.home;
    const both: JSONPath[] = [['servers'], ['mcpServers']];
    const mcpServers: JSONPath[] = [['mcpServers']];
    const sources: McpSource[] = [];

    if (opts.userDataDir) {
        const ide = opts.ideName ?? 'Editor';
        sources.push({ tool: ide, label: `${ide} user settings`, path: path.join(opts.userDataDir, 'User', 'mcp.json'), containers: both, toggleable: false });
        const globalStorage = path.join(opts.userDataDir, 'User', 'globalStorage');
        sources.push({ tool: 'Cline', label: 'Cline', path: path.join(globalStorage, 'saoudrizwan.claude-dev', 'settings', 'cline_mcp_settings.json'), containers: mcpServers, toggleable: true });
        sources.push({ tool: 'Roo Code', label: 'Roo Code', path: path.join(globalStorage, 'rooveterinaryinc.roo-cline', 'settings', 'mcp_settings.json'), containers: mcpServers, toggleable: true });
    }

    for (const folder of opts.workspaceFolders) {
        sources.push({ tool: 'Workspace', label: `${folder.name}/.vscode/mcp.json`, path: path.join(folder.path, '.vscode', 'mcp.json'), containers: both, toggleable: false });
        sources.push({ tool: 'Workspace', label: `${folder.name}/.cursor/mcp.json`, path: path.join(folder.path, '.cursor', 'mcp.json'), containers: both, toggleable: false });
        sources.push({ tool: 'Workspace', label: `${folder.name}/.mcp.json (Claude Code)`, path: path.join(folder.path, '.mcp.json'), containers: mcpServers, toggleable: false });
        sources.push({ tool: 'Workspace', label: `${folder.name}/.gemini/settings.json`, path: path.join(folder.path, '.gemini', 'settings.json'), containers: mcpServers, toggleable: false });
    }

    sources.push({ tool: 'Cursor', label: 'Cursor (global)', path: path.join(home, '.cursor', 'mcp.json'), containers: both, toggleable: false });
    sources.push({ tool: 'Windsurf', label: 'Windsurf', path: path.join(home, '.codeium', 'windsurf', 'mcp_config.json'), containers: mcpServers, toggleable: true });
    sources.push({ tool: 'Antigravity', label: 'Antigravity', path: path.join(home, '.gemini', 'antigravity', 'mcp_config.json'), containers: mcpServers, toggleable: true });
    sources.push({ tool: 'Gemini CLI', label: 'Gemini CLI', path: path.join(home, '.gemini', 'settings.json'), containers: mcpServers, toggleable: false });
    sources.push({
        tool: 'Claude Code', label: 'Claude Code (~/.claude.json)', path: path.join(home, '.claude.json'),
        containers: [['mcpServers'], ...opts.workspaceFolders.map(f => ['projects', f.path, 'mcpServers'])], toggleable: false,
    });
    sources.push({ tool: 'Claude Desktop', label: 'Claude Desktop', path: path.join(env.appData, 'Claude', 'claude_desktop_config.json'), containers: mcpServers, toggleable: false });

    const seen = new Set<string>();
    return sources.filter(s => {
        const key = env.platform === 'linux' ? s.path : s.path.toLowerCase();
        if (seen.has(key)) { return false; }
        seen.add(key);
        return true;
    });
}

/** Sources whose config file exists. */
export function existingMcpSources(env: HostEnv, opts: McpSourceOptions): McpSource[] {
    return candidateMcpSources(env, opts).filter(s => isFile(s.path));
}
