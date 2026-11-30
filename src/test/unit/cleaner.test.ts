import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { buildEnv, HostEnv, PlatformName } from '../../core/env';
import { removeEntries } from '../../core/fsops';
import { ideById, identifyIde, IDES } from '../../core/ides';
import { SafetyGuard } from '../../core/safety';
import { buildTargets, cleanerAllowedBases, scanTargets } from '../../core/targets';

function write(file: string, bytes: number, mtime?: Date) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.alloc(bytes, 1));
    if (mtime) { fs.utimesSync(file, mtime, mtime); }
}

/** A fake home folder that mirrors a real machine, including everything that must survive. */
function fakeMachine(): { env: HostEnv; home: string; protectedFiles: string[]; code: string } {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-home-'));
    const env = buildEnv({ platform: process.platform as PlatformName, home, tmpdir: path.join(home, 'tmp'), uid: process.getuid?.() });
    const code = path.join(env.userDataRoot, 'Code');
    const ag = path.join(home, '.gemini', 'antigravity');
    const old = new Date(Date.now() - 10 * 86_400_000);

    // Cleanable caches
    write(path.join(code, 'Cache', 'Cache_Data', 'data_0'), 1000);
    write(path.join(code, 'CachedData', 'abc123', 'chunk'), 500);
    write(path.join(code, 'logs', '20261130', 'main.log'), 200);
    write(path.join(code, 'Crashpad', 'completed', 'dump.dmp'), 300);
    write(path.join(ag, 'cache', 'marketplaces', 'm.json'), 50);
    write(path.join(ag, 'log', 'cli-1.log'), 70);
    write(path.join(home, '.cache', 'huggingface', 'hub', 'models--x', 'blob'), 2000);
    write(path.join(env.tmpdir, 'old.txt'), 10, old);
    write(path.join(env.tmpdir, 'new.txt'), 10);

    // Must never be touched
    const protectedFiles = [
        path.join(code, 'User', 'settings.json'),
        path.join(code, 'User', 'workspaceStorage', 'id1', 'state.vscdb'),
        path.join(code, 'Crashpad', 'settings.dat'),
        path.join(home, '.vscode', 'extensions', 'pub.ext', 'package.json'),
        path.join(ag, 'brain', 'conv1', 'task.md'),
        path.join(ag, 'conversations', 'conv1.db'),
        path.join(ag, 'worktrees', 'w1', 'file.ts'),
        path.join(ag, 'mcp_config.json'),
        path.join(ag, 'mcp', 'server.json'),
        path.join(ag, 'installation_id'),
        path.join(home, '.gemini', 'oauth_creds.json'),
        path.join(home, '.gemini', 'settings.json'),
        path.join(home, '.gemini', 'antigravity-browser-profile', 'Cookies'),
        path.join(home, '.cursor', 'mcp.json'),
        path.join(home, '.copilot', 'config.json'),
        path.join(home, '.cache', 'huggingface', 'token'),
    ];
    protectedFiles.forEach(f => write(f, 5));
    return { env, home, protectedFiles, code };
}

test('deep clean never plans or deletes protected files', async () => {
    const { env, protectedFiles, home } = fakeMachine();
    const targets = buildTargets({ env, scope: 'all', tempMinAgeDays: 2 });
    const guard = new SafetyGuard(env, { allowedBases: cleanerAllowedBases(env) });
    const scanned = await scanTargets(targets, guard);
    const planned = scanned.flatMap(s => s.entries.map(e => e.path));

    for (const p of planned) {
        for (const f of protectedFiles) {
            assert.ok(!(f === p || f.startsWith(p + path.sep)), `protected ${f} would be removed via ${p}`);
        }
    }

    for (const s of scanned) { await removeEntries(s.entries, guard); }
    for (const f of protectedFiles) { assert.ok(fs.existsSync(f), `protected file was deleted: ${f}`); }
    fs.rmSync(home, { recursive: true, force: true });
});

test('scan finds every allowlisted cache with its recursive size', async () => {
    const { env, home } = fakeMachine();
    const targets = buildTargets({ env, scope: 'all', tempMinAgeDays: 2 });
    const guard = new SafetyGuard(env, { allowedBases: cleanerAllowedBases(env) });
    const scanned = await scanTargets(targets, guard);
    const size = (id: string) => scanned.find(s => s.target.id === id)?.size;

    assert.equal(size('vscode.engine'), 1000);
    assert.equal(size('vscode.compiled'), 500);
    assert.equal(size('vscode.logs'), 200);
    assert.equal(size('vscode.crash'), 300);
    assert.equal(size('antigravity-agent.cache'), 50);
    assert.equal(size('antigravity-agent.logs'), 70);
    assert.equal(size('ai.huggingface'), 2000);

    const hf = scanned.find(s => s.target.id === 'ai.huggingface')!;
    assert.equal(hf.target.defaultChecked, false, 'model downloads must be opt-in');

    const temp = scanned.find(s => s.target.id === 'system.temp')!;
    assert.deepEqual(temp.entries.map(e => path.basename(e.path)), ['old.txt'], 'only old temp files are offered');
    assert.equal(temp.target.defaultChecked, false);
    fs.rmSync(home, { recursive: true, force: true });
});

test('cleaning empties cache folders but keeps the folders', async () => {
    const { env, home, code } = fakeMachine();
    const targets = buildTargets({ env, scope: 'current', current: { def: ideById('vscode'), name: 'VS Code', userDataDir: code }, tempMinAgeDays: 2 });
    const guard = new SafetyGuard(env, { allowedBases: cleanerAllowedBases(env, { name: 'VS Code', userDataDir: code }) });
    const scanned = await scanTargets(targets, guard);
    const ids = scanned.map(s => s.target.id);
    assert.ok(!ids.some(id => id.startsWith('ai.huggingface') || id.startsWith('antigravity')), 'current scope only touches the current IDE');

    let freed = 0;
    for (const s of scanned) { freed += (await removeEntries(s.entries, guard)).freedBytes; }
    assert.equal(freed, 1000 + 500 + 200 + 300);
    assert.ok(fs.existsSync(path.join(code, 'Cache')));
    assert.deepEqual(fs.readdirSync(path.join(code, 'Cache')), []);
    fs.rmSync(home, { recursive: true, force: true });
});

test('safety guard rejects roots, home, outside paths and protected names', () => {
    const home = path.join(os.tmpdir(), 'cc-guard-home');
    const env = buildEnv({ platform: process.platform as PlatformName, home });
    const cacheBase = path.join(home, '.cache');
    const guard = new SafetyGuard(env, { allowedBases: [cacheBase, '/', home] });

    assert.throws(() => guard.assertRemovable(path.parse(home).root));
    assert.throws(() => guard.assertRemovable(home));
    assert.throws(() => guard.assertRemovable(path.dirname(home)));
    assert.throws(() => guard.assertRemovable(path.join(home, 'Documents', 'project')), /outside/);
    assert.throws(() => guard.assertRemovable(path.join(cacheBase, 'huggingface', 'token')), /protected/);
    assert.throws(() => guard.assertRemovable(path.join(cacheBase, 'x', 'extensions', 'y')), /protected/);
    assert.throws(() => guard.assertRemovable(cacheBase), /outside/);
    assert.throws(() => guard.assertRemovable('relative/path'));
    assert.doesNotThrow(() => guard.assertRemovable(path.join(cacheBase, 'github-copilot', 'x')));
});

test('a home folder named like a protected word does not block everything', () => {
    const home = path.join(os.tmpdir(), 'User');
    const env = buildEnv({ platform: process.platform as PlatformName, home });
    const base = path.join(home, '.cache');
    const guard = new SafetyGuard(env, { allowedBases: [base] });
    assert.doesNotThrow(() => guard.assertRemovable(path.join(base, 'github-copilot', 'x')));
});

test('recognizes Antigravity IDE separately from the older Antigravity', () => {
    assert.equal(identifyIde({ userDataDir: '/Users/x/Library/Application Support/Antigravity IDE' })?.id, 'antigravity-ide');
    assert.equal(identifyIde({ userDataDir: '/Users/x/Library/Application Support/Antigravity' })?.id, 'antigravity');
    assert.equal(identifyIde({ uriScheme: 'antigravity-ide' })?.id, 'antigravity-ide');
    assert.equal(identifyIde({ appName: 'Antigravity IDE' })?.id, 'antigravity-ide');
    assert.equal(identifyIde({ appName: 'Visual Studio Code - Insiders' })?.id, 'vscode-insiders');
    assert.equal(identifyIde({ appName: 'Visual Studio Code' })?.id, 'vscode');
    assert.equal(new Set(IDES.map(i => i.dataDirName)).size, IDES.length, 'data folder names are unique');
});

test('Clean Current IDE in Antigravity IDE includes the agent caches', () => {
    const { env, home } = fakeMachine();
    const userDataDir = path.join(env.userDataRoot, 'Antigravity IDE');
    const targets = buildTargets({ env, scope: 'current', current: { def: ideById('antigravity-ide'), name: 'Antigravity IDE', userDataDir }, tempMinAgeDays: 2 });
    const ids = targets.map(t => t.id);
    assert.ok(ids.includes('antigravity-ide.engine'));
    assert.ok(ids.includes('antigravity-agent.cache'));
    fs.rmSync(home, { recursive: true, force: true });
});
