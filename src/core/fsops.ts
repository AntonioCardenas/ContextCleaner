// Recursive size measurement and guarded deletion of folder contents.
import * as fs from 'fs';
import * as path from 'path';
import { SafetyGuard } from './safety';

/** Limits how many filesystem calls run at once so huge caches do not exhaust file handles. */
class Limiter {
    private active = 0;
    private readonly queue: (() => void)[] = [];
    constructor(private readonly max: number) { }

    async run<T>(fn: () => Promise<T>): Promise<T> {
        if (this.active >= this.max) {
            await new Promise<void>(resolve => this.queue.push(resolve));
        }
        this.active++;
        try {
            return await fn();
        } finally {
            this.active--;
            this.queue.shift()?.();
        }
    }
}

const limiter = new Limiter(64);

/** Size in bytes of a file or folder, recursively. Symlinks count as 0 and are not followed. */
export async function sizeOf(p: string): Promise<number> {
    let stat: fs.Stats;
    try {
        stat = await limiter.run(() => fs.promises.lstat(p));
    } catch {
        return 0;
    }
    if (stat.isSymbolicLink()) { return 0; }
    if (!stat.isDirectory()) { return stat.size; }
    let entries: string[];
    try {
        entries = await limiter.run(() => fs.promises.readdir(p));
    } catch {
        return 0;
    }
    const sizes = await Promise.all(entries.map(e => sizeOf(path.join(p, e))));
    return sizes.reduce((a, b) => a + b, 0);
}

export interface EntryFilter {
    /** Only entries whose modification time is older than this many days. */
    minAgeDays?: number;
    /** Only entries owned by this uid (POSIX). */
    ownerUid?: number;
}

export interface Entry {
    path: string;
    size: number;
}

/**
 * Lists the direct children of `dir` that pass the filter and the safety
 * guard, with their recursive sizes. Sockets and pipes are always skipped.
 */
export async function listRemovableEntries(dir: string, guard: SafetyGuard, filter: EntryFilter = {}, now = Date.now()): Promise<Entry[]> {
    try {
        guard.assertContainer(dir);
    } catch {
        return [];
    }
    let names: string[];
    try {
        names = await fs.promises.readdir(dir);
    } catch {
        return [];
    }
    const cutoff = filter.minAgeDays !== undefined ? now - filter.minAgeDays * 86_400_000 : undefined;
    const results = await Promise.all(names.map(async (name): Promise<Entry | undefined> => {
        const full = path.join(dir, name);
        if (!guard.isRemovable(full)) { return undefined; }
        let stat: fs.Stats;
        try {
            stat = await fs.promises.lstat(full);
        } catch {
            return undefined;
        }
        if (stat.isSocket() || stat.isFIFO() || stat.isCharacterDevice() || stat.isBlockDevice()) { return undefined; }
        if (cutoff !== undefined && stat.mtimeMs > cutoff) { return undefined; }
        if (filter.ownerUid !== undefined && stat.uid !== filter.ownerUid) { return undefined; }
        return { path: full, size: await sizeOf(full) };
    }));
    return results.filter((e): e is Entry => e !== undefined);
}

export interface RemoveResult {
    freedBytes: number;
    removed: number;
    failed: { path: string; error: string }[];
}

/** Removes the given entries after re-checking each one with the guard. */
export async function removeEntries(entries: Entry[], guard: SafetyGuard, onLog?: (msg: string) => void): Promise<RemoveResult> {
    const result: RemoveResult = { freedBytes: 0, removed: 0, failed: [] };
    for (const entry of entries) {
        try {
            guard.assertRemovable(entry.path);
            await fs.promises.rm(entry.path, { recursive: true, force: true });
            result.freedBytes += entry.size;
            result.removed++;
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            result.failed.push({ path: entry.path, error: message });
            onLog?.(`[SKIPPED] ${entry.path}: ${message}`);
        }
    }
    return result;
}
