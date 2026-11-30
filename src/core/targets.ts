// The allowlist of things Context Cleaner may delete. Every entry is a folder
// whose contents the owning tool recreates on its own. Nothing outside this
// list is ever touched by the cleaner.
import * as fs from 'fs';
import * as path from 'path';
import { HostEnv } from './env';
import { EntryFilter, Entry, listRemovableEntries } from './fsops';
import { findInstalledIdes, IdeDef, isDir } from './ides';
import { SafetyGuard } from './safety';

export type Risk = 'low' | 'medium' | 'high';
export type Scope = 'current' | 'all';

export interface CleanTarget {
    id: string;
    group: string;
    label: string;
    /** Folders whose direct children are removed. The folders themselves stay. */
    dirs: string[];
    risk: Risk;
    defaultChecked: boolean;
    note?: string;
    filter?: EntryFilter;
}

export interface CurrentIde {
    def?: IdeDef;
    name: string;
    userDataDir?: string;
}

export interface TargetContext {
    env: HostEnv;
    scope: Scope;
    current?: CurrentIde;
    tempMinAgeDays: number;
}

const ENGINE_CACHE_DIRS = ['Cache', 'Code Cache', 'GPUCache', 'DawnGraphiteCache', 'DawnWebGPUCache', path.join('Service Worker', 'CacheStorage'), path.join('Service Worker', 'ScriptCache')];
const COMPILED_CACHE_DIRS = ['CachedData', 'CachedProfilesData'];
const CRASH_DIRS = ['completed', 'pending', 'new', 'attachments'].map(d => path.join('Crashpad', d));

function ideTargets(env: HostEnv, key: string, name: string, userDataDir: string, def?: IdeDef): CleanTarget[] {
    const inData = (dirs: string[]) => dirs.map(d => path.join(userDataDir, d));
    const targets: CleanTarget[] = [
        { id: `${key}.engine`, group: name, label: 'Browser engine caches (Cache, Code Cache, GPUCache)', dirs: inData(ENGINE_CACHE_DIRS), risk: 'low', defaultChecked: true },
        { id: `${key}.compiled`, group: name, label: 'Compiled code and profile caches (CachedData)', dirs: inData(COMPILED_CACHE_DIRS), risk: 'low', defaultChecked: true },
        { id: `${key}.vsix`, group: name, label: 'Downloaded extension packages (CachedExtensionVSIXs)', dirs: inData(['CachedExtensionVSIXs']), risk: 'low', defaultChecked: true },
        { id: `${key}.logs`, group: name, label: 'Logs', dirs: inData(['logs']), risk: 'low', defaultChecked: true },
        { id: `${key}.crash`, group: name, label: 'Crash reports', dirs: inData(CRASH_DIRS), risk: 'low', defaultChecked: true },
    ];
    if (env.platform === 'darwin' && def) {
        targets.push({
            id: `${key}.oscache`, group: name, label: 'macOS cache folder (~/Library/Caches)',
            dirs: def.macBundleIds.map(b => path.join(env.cacheHome, b)), risk: 'low', defaultChecked: true,
        });
        targets.push({
            id: `${key}.updates`, group: name, label: 'Downloaded app updates',
            dirs: def.macBundleIds.map(b => path.join(env.cacheHome, `${b}.ShipIt`)), risk: 'low', defaultChecked: false,
            note: 'Leave unchecked if an update is waiting to install',
        });
    }
    return targets;
}

function antigravityAgentTargets(env: HostEnv): CleanTarget[] {
    const root = path.join(env.home, '.gemini', 'antigravity');
    return [
        { id: 'antigravity-agent.cache', group: 'Antigravity agent', label: 'Plugin marketplace cache', dirs: [path.join(root, 'cache')], risk: 'low', defaultChecked: true },
        { id: 'antigravity-agent.logs', group: 'Antigravity agent', label: 'Agent logs and crash logs', dirs: [path.join(root, 'log'), path.join(root, 'crashes')], risk: 'low', defaultChecked: true },
    ];
}

function copilotTarget(env: HostEnv): CleanTarget {
    return { id: 'ai.copilot', group: 'AI tools', label: 'GitHub Copilot cache', dirs: [path.join(env.home, '.cache', 'github-copilot')], risk: 'low', defaultChecked: true };
}

function huggingFaceRoot(env: HostEnv): string {
    return env.vars.HF_HOME || path.join(env.home, '.cache', 'huggingface');
}

function modelCacheTargets(env: HostEnv): CleanTarget[] {
    return [
        {
            id: 'ai.huggingface', group: 'AI tools', label: 'HuggingFace downloaded models', dirs: [path.join(huggingFaceRoot(env), 'hub')],
            risk: 'high', defaultChecked: false, note: 'Models download again the next time they are used',
        },
        {
            id: 'ai.torch', group: 'AI tools', label: 'PyTorch Hub downloaded models', dirs: [path.join(env.home, '.cache', 'torch', 'hub')],
            risk: 'high', defaultChecked: false, note: 'Models download again the next time they are used',
        },
    ];
}

function jetBrainsSystemRoot(env: HostEnv): string {
    return path.join(env.cacheHome, 'JetBrains');
}

function jetBrainsTarget(env: HostEnv): CleanTarget | undefined {
    const root = jetBrainsSystemRoot(env);
    let products: string[] = [];
    try {
        products = fs.readdirSync(root).filter(p => isDir(path.join(root, p)));
    } catch {
        return undefined;
    }
    if (products.length === 0) { return undefined; }
    const dirs = products.flatMap(p => ['caches', 'index', 'log', 'tmp', 'jcef_cache'].map(d => path.join(root, p, d)));
    return {
        id: 'jetbrains.caches', group: 'JetBrains IDEs', label: 'Caches, indexes and logs', dirs,
        risk: 'medium', defaultChecked: false, note: 'Projects are re-indexed on the next start. Local History is kept.',
    };
}

function tempTarget(env: HostEnv, minAgeDays: number): CleanTarget {
    return {
        id: 'system.temp', group: 'System', label: `Your temp files older than ${minAgeDays} days`, dirs: [env.tmpdir],
        risk: 'medium', defaultChecked: false, note: 'Only files you own. Sockets and recent files are skipped.',
        filter: { minAgeDays, ownerUid: env.uid },
    };
}

/** Builds the list of cleanable targets for the chosen scope. */
export function buildTargets(ctx: TargetContext): CleanTarget[] {
    const { env, scope, current } = ctx;
    const targets: CleanTarget[] = [];
    const seenDataDirs = new Set<string>();
    const norm = (p: string) => (env.platform === 'linux' ? path.resolve(p) : path.resolve(p).toLowerCase());

    const addIde = (name: string, userDataDir: string, def?: IdeDef) => {
        const key = norm(userDataDir);
        if (seenDataDirs.has(key)) { return; }
        seenDataDirs.add(key);
        targets.push(...ideTargets(env, def?.id ?? 'current', name, userDataDir, def));
    };

    if (current?.userDataDir) {
        addIde(current.name, current.userDataDir, current.def);
    }

    if (scope === 'current') {
        if (current?.def?.id === 'antigravity' || current?.def?.id === 'antigravity-ide') { targets.push(...antigravityAgentTargets(env)); }
        if (current?.def?.id === 'vscode' || current?.def?.id === 'vscode-insiders') { targets.push(copilotTarget(env)); }
        return targets;
    }

    for (const install of findInstalledIdes(env)) {
        addIde(install.def.name, install.userDataDir, install.def);
    }
    targets.push(...antigravityAgentTargets(env));
    targets.push(copilotTarget(env));
    const jb = jetBrainsTarget(env);
    if (jb) { targets.push(jb); }
    targets.push(...modelCacheTargets(env));
    targets.push(tempTarget(env, ctx.tempMinAgeDays));
    return targets;
}

/** Base folders the cleaner may delete inside. Used to build the SafetyGuard. */
export function cleanerAllowedBases(env: HostEnv, current?: CurrentIde): string[] {
    const bases = findInstalledIdes(env).map(i => i.userDataDir);
    if (current?.userDataDir) { bases.push(current.userDataDir); }
    bases.push(env.cacheHome, path.join(env.home, '.cache'), path.join(env.home, '.gemini', 'antigravity'), env.tmpdir);
    if (env.vars.HF_HOME) { bases.push(env.vars.HF_HOME); }
    return bases;
}

export interface ScannedTarget {
    target: CleanTarget;
    entries: Entry[];
    size: number;
}

/** Measures every target. Targets with nothing to remove are dropped. */
export async function scanTargets(targets: CleanTarget[], guard: SafetyGuard, onProgress?: (t: CleanTarget) => void): Promise<ScannedTarget[]> {
    const scanned: ScannedTarget[] = [];
    for (const target of targets) {
        onProgress?.(target);
        const entries: Entry[] = [];
        for (const dir of target.dirs) {
            if (!isDir(dir)) { continue; }
            entries.push(...await listRemovableEntries(dir, guard, target.filter));
        }
        const size = entries.reduce((a, e) => a + e.size, 0);
        if (entries.length > 0) {
            scanned.push({ target, entries, size });
        }
    }
    return scanned;
}
