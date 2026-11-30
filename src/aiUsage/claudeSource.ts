// Claude Code session logs: ~/.claude/projects/**/*.jsonl (or CLAUDE_CONFIG_DIR).
import * as fs from 'fs';
import * as path from 'path';
import { dedupeEvents, LimitEvent, parseClaudeLimit } from './limits';
import { LineTail, listFiles } from './lineTail';
import { costOf } from './pricing';
import { num, RecordStore, UsageRecord } from './records';

const DAY = 86_400_000;

/** Claude Code project log folders, from a setting, CLAUDE_CONFIG_DIR, or the defaults. */
export function claudeProjectRoots(home: string, configured: string | undefined, envVar: string | undefined): string[] {
    const dirs = configured?.trim()
        ? [configured.trim()]
        : envVar?.trim()
            ? envVar.split(',').map(s => s.trim()).filter(Boolean)
            : [path.join(home, '.claude'), path.join(home, '.config', 'claude')];
    return dirs.map(d => path.join(d.replace(/^~(?=$|[\\/])/, home), 'projects'));
}

/** Turns "-Users-me-Documents-GitHub-my-app" into a readable project name. */
export function decodeProjectDir(dir: string): string {
    const parts = dir.split('-').filter(Boolean);
    return parts.length ? parts.slice(-2).join('-') : dir;
}

/** Extracts a usage record from a parsed Claude Code log line. */
export function parseClaudeUsage(d: Record<string, unknown>, fallbackProject: string): UsageRecord | undefined {
    if (d.type !== undefined && d.type !== 'assistant') { return undefined; }
    const msg = d.message as Record<string, unknown> | undefined;
    if (!msg || typeof msg !== 'object') { return undefined; }
    const u = msg.usage as Record<string, unknown> | undefined;
    if (!u || typeof u !== 'object') { return undefined; }
    const model = typeof msg.model === 'string' ? msg.model : '';
    if (!model || model.startsWith('<')) { return undefined; }
    const ts = typeof d.timestamp === 'string' ? Date.parse(d.timestamp) : NaN;
    if (!Number.isFinite(ts)) { return undefined; }

    const input = num(u.input_tokens);
    const output = num(u.output_tokens);
    const cacheRead = num(u.cache_read_input_tokens);
    // cache_creation_input_tokens is already the total; cache_creation only splits it by TTL.
    const cacheWriteTotal = num(u.cache_creation_input_tokens);
    const breakdown = (u.cache_creation ?? {}) as Record<string, unknown>;
    const cacheWrite1h = Math.min(cacheWriteTotal, num(breakdown.ephemeral_1h_input_tokens));
    const cacheWrite5m = cacheWriteTotal - cacheWrite1h;
    if (input + output + cacheRead + cacheWriteTotal === 0) { return undefined; }

    const cwd = typeof d.cwd === 'string' ? d.cwd : '';
    const project = cwd ? cwd.split(/[\\/]/).filter(Boolean).pop() ?? fallbackProject : fallbackProject;
    const tokens = { input, output, cacheWrite5m, cacheWrite1h, cacheRead };
    return { provider: 'claude', ts, model, project, ...tokens, cost: costOf(model, tokens) };
}

export function claudeRecordKey(d: Record<string, unknown>): string | undefined {
    const msg = d.message as Record<string, unknown> | undefined;
    if (msg && typeof msg.id === 'string') {
        return `${msg.id}:${typeof d.requestId === 'string' ? d.requestId : ''}`;
    }
    return typeof d.uuid === 'string' ? d.uuid : undefined;
}

export class ClaudeSource {
    private tail = new LineTail();
    private store = new RecordStore();
    private events: LimitEvent[] = [];

    constructor(readonly roots: string[], private readonly localTimeZone?: string, private readonly retentionDays = 35) { }

    get bytesRead(): number {
        return this.tail.bytesRead;
    }

    hasLogs(): boolean {
        return this.roots.some(r => fs.existsSync(r));
    }

    records(): readonly UsageRecord[] {
        return this.store.records();
    }

    limitEvents(): readonly LimitEvent[] {
        return this.events;
    }

    /** Reads new log data. Returns true when anything changed. */
    async refresh(now = Date.now()): Promise<boolean> {
        const cutoff = now - this.retentionDays * DAY;
        this.tail.resetCounters();
        let changed = false;
        const eventsBefore = this.events.length;

        for (const root of this.roots) {
            const files = await listFiles(root, name => name.endsWith('.jsonl'), cutoff, this.tail);
            for (const file of files) {
                const project = decodeProjectDir(path.relative(root, file).split(path.sep)[0]);
                const status = await this.tail.read(file, line => {
                    if (!line.includes('"usage"') && !line.includes('rate_limit')) { return; }
                    let d: Record<string, unknown>;
                    try {
                        d = JSON.parse(line);
                    } catch {
                        return;
                    }
                    const limit = parseClaudeLimit(d, this.localTimeZone);
                    if (limit) {
                        this.events.push(limit);
                        return;
                    }
                    const rec = parseClaudeUsage(d, project);
                    if (rec && rec.ts >= cutoff && this.store.add(rec, claudeRecordKey(d))) { changed = true; }
                }, { acceptUnterminatedJson: true });
                if (status === 'truncated') {
                    this.reset();
                    return this.refresh(now);
                }
            }
        }

        if (this.events.length !== eventsBefore) {
            this.events = dedupeEvents(this.events.filter(e => e.ts >= cutoff));
            changed = true;
        }
        if (this.store.prune(cutoff)) { changed = true; }
        return changed;
    }

    private reset(): void {
        this.tail.clear();
        this.store.clear();
        this.events = [];
    }
}
