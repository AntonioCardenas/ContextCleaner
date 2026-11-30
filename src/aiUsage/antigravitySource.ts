// Antigravity usage from its local files:
// - Agent and CLI transcripts (~/.gemini/antigravity/brain/<id>/.system_generated/logs/transcript.jsonl)
//   record exact token counts per model step.
// - IDE transcripts (~/.gemini/antigravity-ide/brain/...) record model responses but no token
//   counts, so only response counts are available for the IDE.
// - Agent logs (~/.gemini/antigravity/log/cli-*.log) record real quota events with reset times.
import * as fs from 'fs';
import * as path from 'path';
import { dedupeEvents, LimitEvent, parseAntigravityLimit } from './limits';
import { LineTail, listFiles } from './lineTail';
import { num, RecordStore, UsageRecord } from './records';

const DAY = 86_400_000;

export function antigravityPaths(home: string) {
    const gemini = path.join(home, '.gemini');
    return {
        tokenRoots: [path.join(gemini, 'antigravity', 'brain'), path.join(gemini, 'antigravity-cli', 'brain')],
        ideRoots: [path.join(gemini, 'antigravity-ide', 'brain')],
        logRoots: [path.join(gemini, 'antigravity', 'log'), path.join(gemini, 'antigravity-cli', 'log')],
    };
}

/** Models from other vendors count against Antigravity's third-party quota. */
export function antigravityPool(model: string): 'gemini' | 'third-party' {
    return /^(claude|gpt|o\d|openai|anthropic)/i.test(model) ? 'third-party' : 'gemini';
}

function isTranscript(name: string, full: string): boolean {
    return name === 'transcript.jsonl' && full.includes(`${path.sep}.system_generated${path.sep}logs${path.sep}`) && !full.includes(`${path.sep}chunks${path.sep}`);
}

function conversationId(root: string, file: string): string {
    return `${path.basename(path.dirname(root))}:${path.relative(root, file).split(path.sep)[0]}`;
}

export function parseLogFileDate(file: string): Date | undefined {
    const m = /cli-(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})\.log$/.exec(path.basename(file));
    if (!m) { return undefined; }
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6]));
}

export class AntigravitySource {
    private tail = new LineTail();
    private store = new RecordStore();
    private ideResponses = new Map<string, number>();
    private events: LimitEvent[] = [];
    private lastModel = new Map<string, string>();
    private readonly paths: ReturnType<typeof antigravityPaths>;

    constructor(home: string, private readonly retentionDays = 35) {
        this.paths = antigravityPaths(home);
    }

    get bytesRead(): number {
        return this.tail.bytesRead;
    }

    hasData(): boolean {
        return [...this.paths.tokenRoots, ...this.paths.ideRoots].some(r => fs.existsSync(r));
    }

    records(): readonly UsageRecord[] {
        return this.store.records();
    }

    limitEvents(): readonly LimitEvent[] {
        return this.events;
    }

    /** Timestamps of IDE model responses (no token counts are stored for these). */
    ideResponseTimes(): number[] {
        return [...this.ideResponses.values()].sort((a, b) => a - b);
    }

    async refresh(now = Date.now()): Promise<boolean> {
        const cutoff = now - this.retentionDays * DAY;
        this.tail.resetCounters();
        let changed = false;

        for (const root of this.paths.tokenRoots) {
            for (const file of await listFiles(root, isTranscript, cutoff, this.tail, 4)) {
                const conv = conversationId(root, file);
                const status = await this.tail.read(file, line => {
                    if (!line.includes('"input_tokens"')) { return; }
                    let d: Record<string, unknown>;
                    try {
                        d = JSON.parse(line);
                    } catch {
                        return;
                    }
                    const ts = typeof d.created_at === 'string' ? Date.parse(d.created_at) : NaN;
                    if (!Number.isFinite(ts) || ts < cutoff) { return; }
                    let model = typeof d.model === 'string' && d.model ? d.model : this.lastModel.get(file);
                    if (typeof d.model === 'string' && d.model) { this.lastModel.set(file, d.model); }
                    model = model ?? 'unspecified model';
                    const rec: UsageRecord = {
                        provider: 'antigravity',
                        pool: antigravityPool(model),
                        ts,
                        model,
                        project: 'Antigravity',
                        input: num(d.input_tokens),
                        output: num(d.output_tokens),
                        cacheWrite5m: 0,
                        cacheWrite1h: 0,
                        cacheRead: num(d.cache_read_tokens),
                        cost: 0,
                    };
                    if (rec.input + rec.output + rec.cacheRead === 0) { return; }
                    // A step index is reused when a step is retried; each retry is a separate model call.
                    const key = `${conv}:${String(d.step_index)}:${String(d.created_at)}`;
                    if (this.store.add(rec, key)) { changed = true; }
                }, { acceptUnterminatedJson: true });
                if (status === 'truncated') {
                    this.reset();
                    return this.refresh(now);
                }
            }
        }

        for (const root of this.paths.ideRoots) {
            for (const file of await listFiles(root, isTranscript, cutoff, this.tail, 4)) {
                const conv = conversationId(root, file);
                await this.tail.read(file, line => {
                    if (!line.includes('PLANNER_RESPONSE')) { return; }
                    try {
                        const d = JSON.parse(line) as Record<string, unknown>;
                        if (d.type !== 'PLANNER_RESPONSE' || d.source !== 'MODEL') { return; }
                        const ts = typeof d.created_at === 'string' ? Date.parse(d.created_at) : NaN;
                        if (!Number.isFinite(ts) || ts < cutoff) { return; }
                        const key = `${conv}:${String(d.step_index)}:${String(d.created_at)}`;
                        if (!this.ideResponses.has(key)) {
                            this.ideResponses.set(key, ts);
                            changed = true;
                        }
                    } catch {
                        // ignore malformed lines
                    }
                }, { acceptUnterminatedJson: true });
            }
        }

        const eventsBefore = this.events.length;
        for (const root of this.paths.logRoots) {
            for (const file of await listFiles(root, name => /^cli-\d{8}_\d{6}\.log$/.test(name), cutoff, this.tail, 0)) {
                const fileDate = parseLogFileDate(file);
                if (!fileDate) { continue; }
                await this.tail.read(file, line => {
                    if (!line.includes('quota reached')) { return; }
                    const e = parseAntigravityLimit(line, fileDate);
                    if (e && e.ts >= cutoff) { this.events.push(e); }
                });
            }
        }
        if (this.events.length !== eventsBefore) {
            this.events = dedupeEvents(this.events);
            changed = true;
        }

        for (const [k, ts] of this.ideResponses) {
            if (ts < cutoff) { this.ideResponses.delete(k); changed = true; }
        }
        if (this.store.prune(cutoff)) { changed = true; }
        return changed;
    }

    private reset(): void {
        this.tail.clear();
        this.store.clear();
        this.ideResponses.clear();
        this.events = [];
        this.lastModel.clear();
    }
}
