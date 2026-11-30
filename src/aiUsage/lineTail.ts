// Incremental line reader: remembers how far each file was read and returns
// only complete lines appended since then.
import * as fs from 'fs';
import * as path from 'path';

interface Cursor {
    offset: number;
    size: number;
    mtimeMs: number;
}

const CHUNK = 1 << 20;

export class LineTail {
    private cursors = new Map<string, Cursor>();
    /** Bytes consumed by reads since the last call to resetCounters(). */
    bytesRead = 0;

    isTracked(file: string): boolean {
        return this.cursors.has(file);
    }

    resetCounters(): void {
        this.bytesRead = 0;
    }

    clear(): void {
        this.cursors.clear();
    }

    /**
     * Calls onLine for each complete new line. Returns 'truncated' when the
     * file shrank since the last read (the caller should rebuild), otherwise 'ok'.
     */
    async read(file: string, onLine: (line: string) => void, opts: { acceptUnterminatedJson?: boolean } = {}): Promise<'ok' | 'truncated' | 'missing'> {
        let stat: fs.Stats;
        try {
            stat = await fs.promises.stat(file);
        } catch {
            return 'missing';
        }
        const cursor = this.cursors.get(file);
        if (cursor && stat.size < cursor.offset) { return 'truncated'; }
        if (cursor && stat.size === cursor.size && stat.mtimeMs === cursor.mtimeMs) { return 'ok'; }
        const start = cursor?.offset ?? 0;
        const consumed = await readLines(file, start, stat.size, onLine, opts.acceptUnterminatedJson ?? false);
        this.bytesRead += consumed - start;
        this.cursors.set(file, { offset: consumed, size: stat.size, mtimeMs: stat.mtimeMs });
        return 'ok';
    }
}

async function readLines(file: string, start: number, end: number, onLine: (line: string) => void, acceptJsonTail: boolean): Promise<number> {
    if (end <= start) { return start; }
    const fh = await fs.promises.open(file, 'r');
    let pos = start;
    let consumedTo = start;
    let leftover: Buffer = Buffer.alloc(0);
    try {
        while (pos < end) {
            const n = Math.min(CHUNK, end - pos);
            const buf = Buffer.allocUnsafe(n);
            const { bytesRead } = await fh.read(buf, 0, n, pos);
            if (bytesRead === 0) { break; }
            pos += bytesRead;
            const data = leftover.length ? Buffer.concat([leftover, buf.subarray(0, bytesRead)]) : buf.subarray(0, bytesRead);
            // 0x0a never occurs inside a multi-byte UTF-8 sequence, so splitting on it is safe.
            const nl = data.lastIndexOf(0x0a);
            if (nl === -1) {
                leftover = data;
                continue;
            }
            for (const line of data.subarray(0, nl).toString('utf8').split('\n')) {
                const trimmed = line.endsWith('\r') ? line.slice(0, -1) : line;
                if (trimmed) { onLine(trimmed); }
            }
            leftover = data.subarray(nl + 1);
            consumedTo = pos - leftover.length;
        }
        if (acceptJsonTail && leftover.length > 0) {
            const tail = leftover.toString('utf8');
            try {
                JSON.parse(tail);
                onLine(tail);
                consumedTo = pos;
            } catch {
                // Still being written; read it next time.
            }
        }
    } finally {
        await fh.close();
    }
    return consumedTo;
}

/** Recursively lists files under `root` whose name passes `match`, skipping files older than `cutoff` unless already tracked. */
export async function listFiles(root: string, match: (name: string, full: string) => boolean, cutoff: number, tail: LineTail, maxDepth = 6): Promise<string[]> {
    const out: string[] = [];
    const walk = async (dir: string, depth: number) => {
        if (depth > maxDepth) { return; }
        let entries: fs.Dirent[];
        try {
            entries = await fs.promises.readdir(dir, { withFileTypes: true });
        } catch {
            return;
        }
        for (const e of entries) {
            const full = path.join(dir, e.name);
            if (e.isDirectory()) {
                await walk(full, depth + 1);
            } else if (e.isFile() && match(e.name, full)) {
                if (!tail.isTracked(full)) {
                    try {
                        if ((await fs.promises.stat(full)).mtimeMs < cutoff) { continue; }
                    } catch {
                        continue;
                    }
                }
                out.push(full);
            }
        }
    };
    await walk(root, 0);
    return out;
}
