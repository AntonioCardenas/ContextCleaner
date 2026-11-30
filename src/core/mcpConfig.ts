// Reads MCP server definitions from JSON or JSONC config files and toggles a
// server's "disabled" flag without touching comments or formatting.
import { applyEdits, findNodeAtLocation, getNodeValue, JSONPath, modify, Node, parseTree, ParseError, printParseErrorCode } from 'jsonc-parser';

export interface McpServerEntry {
    name: string;
    /** JSON path to the server object, for example ["mcpServers", "github"]. */
    keyPath: JSONPath;
    transport: 'stdio' | 'remote';
    command?: string;
    args: string[];
    url?: string;
    disabled: boolean;
    /** Character offset of the server key, used to jump to it in an editor. */
    offset: number;
}

export interface ParsedMcpConfig {
    servers: McpServerEntry[];
    errors: string[];
}

/** Where servers live inside a config file. Most tools use one of these two keys. */
export const DEFAULT_SERVER_CONTAINERS: JSONPath[] = [['servers'], ['mcpServers']];

export function parseMcpServers(text: string, containers: JSONPath[] = DEFAULT_SERVER_CONTAINERS): ParsedMcpConfig {
    const parseErrors: ParseError[] = [];
    const root = parseTree(text, parseErrors, { allowTrailingComma: true, disallowComments: false });
    const errors = parseErrors.map(e => `${printParseErrorCode(e.error)} at offset ${e.offset}`);
    const servers: McpServerEntry[] = [];
    if (!root) { return { servers, errors }; }

    for (const container of containers) {
        const node = findNodeAtLocation(root, container);
        if (!node || node.type !== 'object' || !node.children) { continue; }
        for (const prop of node.children) {
            const entry = toEntry(prop, container);
            if (entry) { servers.push(entry); }
        }
    }
    return { servers, errors };
}

function toEntry(prop: Node, container: JSONPath): McpServerEntry | undefined {
    const [keyNode, valueNode] = prop.children ?? [];
    if (!keyNode || !valueNode || valueNode.type !== 'object') { return undefined; }
    const name = String(keyNode.value);
    const value = getNodeValue(valueNode) as Record<string, unknown>;
    const args = Array.isArray(value.args) ? value.args.map(a => String(a)) : [];
    const url = typeof value.url === 'string' ? value.url : (typeof value.serverUrl === 'string' ? value.serverUrl : (typeof value.httpUrl === 'string' ? value.httpUrl : undefined));
    const command = typeof value.command === 'string' ? value.command : undefined;
    const type = typeof value.type === 'string' ? value.type.toLowerCase() : '';
    const transport: 'stdio' | 'remote' = url || type === 'http' || type === 'sse' || type === 'streamable-http' ? 'remote' : 'stdio';
    return {
        name,
        keyPath: [...container, name],
        transport,
        command,
        args,
        url,
        disabled: value.disabled === true,
        offset: keyNode.offset,
    };
}

/** The command line a stdio server runs, or its URL for remote servers. */
export function launchLine(entry: McpServerEntry): string {
    if (entry.transport === 'remote') { return entry.url ?? '(remote server)'; }
    return [entry.command ?? '', ...entry.args].join(' ').trim();
}

/**
 * Returns the config text with the server enabled or disabled. Disabling sets
 * "disabled": true; enabling removes the property. Comments and formatting
 * elsewhere in the file are preserved.
 */
export function setServerDisabled(text: string, keyPath: JSONPath, disabled: boolean): string {
    const root = parseTree(text, [], { allowTrailingComma: true, disallowComments: false });
    const server = root ? findNodeAtLocation(root, keyPath) : undefined;
    if (!server || server.type !== 'object') {
        throw new Error(`Server ${String(keyPath[keyPath.length - 1])} not found`);
    }
    const existing = findNodeAtLocation(server, ['disabled']);

    // No formatter is used on purpose: it would also reformat neighboring
    // properties. Edits touch only the "disabled" property itself.
    if (!disabled) {
        return existing ? applyEdits(text, modify(text, [...keyPath, 'disabled'], undefined, {})) : text;
    }
    if (existing) {
        return applyEdits(text, modify(text, [...keyPath, 'disabled'], true, {}));
    }
    const props = server.children ?? [];
    if (props.length === 0) {
        return applyEdits(text, [{ offset: server.offset + 1, length: 0, content: '"disabled": true' }]);
    }
    const last = props[props.length - 1];
    const lastEnd = last.offset + last.length;
    const multiLine = text.slice(server.offset, server.offset + server.length).includes('\n');
    let content = ', "disabled": true';
    if (multiLine) {
        const lineStart = text.lastIndexOf('\n', last.offset) + 1;
        const indent = /^[ \t]*/.exec(text.slice(lineStart))![0];
        const eol = text.includes('\r\n') ? '\r\n' : '\n';
        content = `,${eol}${indent}"disabled": true`;
    }
    return applyEdits(text, [{ offset: lastEnd, length: 0, content }]);
}
