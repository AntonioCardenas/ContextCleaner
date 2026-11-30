import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { launchLine, parseMcpServers, setServerDisabled } from '../../core/mcpConfig';

const VSCODE_STYLE = `{
  // Servers for this workspace
  "servers": {
    "github": {
      "type": "http",
      "url": "https://api.githubcopilot.com/mcp/"
    },
    "playwright": {
      "command": "npx",
      "args": ["@playwright/mcp@latest"], // trailing comment
    },
  },
  "inputs": []
}
`;

const WINDSURF_STYLE = `{
    /* user servers */
    "mcpServers": {
        "filesystem": {
            "command": "npx",
            "args": ["-y", "@modelcontextprotocol/server-filesystem", "/tmp"]
        },
        "memory": { "command": "npx", "args": ["-y", "@modelcontextprotocol/server-memory"], "disabled": true }
    }
}
`;

test('parses VS Code style JSONC with comments, trailing commas and remote servers', () => {
    const { servers, errors } = parseMcpServers(VSCODE_STYLE);
    assert.deepEqual(errors, []);
    assert.equal(servers.length, 2);
    const github = servers.find(s => s.name === 'github')!;
    assert.equal(github.transport, 'remote');
    assert.equal(launchLine(github), 'https://api.githubcopilot.com/mcp/');
    const pw = servers.find(s => s.name === 'playwright')!;
    assert.equal(pw.transport, 'stdio');
    assert.equal(launchLine(pw), 'npx @playwright/mcp@latest');
    assert.equal(VSCODE_STYLE.slice(pw.offset, pw.offset + 12), '"playwright"');
});

test('parses mcpServers and the disabled flag', () => {
    const { servers } = parseMcpServers(WINDSURF_STYLE);
    assert.deepEqual(servers.map(s => [s.name, s.disabled]), [['filesystem', false], ['memory', true]]);
});

test('toggling keeps comments and round-trips byte for byte', () => {
    const off = setServerDisabled(WINDSURF_STYLE, ['mcpServers', 'filesystem'], true);
    assert.ok(off.includes('/* user servers */'));
    assert.equal(parseMcpServers(off).servers.find(s => s.name === 'filesystem')!.disabled, true);
    const on = setServerDisabled(off, ['mcpServers', 'filesystem'], false);
    assert.equal(on, WINDSURF_STYLE);

    const enabled = setServerDisabled(WINDSURF_STYLE, ['mcpServers', 'memory'], false);
    assert.equal(parseMcpServers(enabled).servers.find(s => s.name === 'memory')!.disabled, false);
    assert.ok(enabled.includes('/* user servers */'));
});

test('reads Claude Code user and project servers from .claude.json', () => {
    const text = JSON.stringify({
        mcpServers: { context7: { type: 'http', url: 'https://mcp.context7.com/mcp' } },
        projects: { '/work/app': { mcpServers: { db: { command: 'node', args: ['db.js'] } } } },
    });
    const { servers } = parseMcpServers(text, [['mcpServers'], ['projects', '/work/app', 'mcpServers']]);
    assert.deepEqual(servers.map(s => s.name), ['context7', 'db']);
    assert.deepEqual(servers[1].keyPath, ['projects', '/work/app', 'mcpServers', 'db']);
});

test('broken JSON does not crash', () => {
    const { servers, errors } = parseMcpServers('{ "mcpServers": { "x": ');
    assert.equal(servers.length, 0);
    assert.ok(errors.length > 0);
});
