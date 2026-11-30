// Shared record type for every usage source.

export type Provider = 'claude' | 'antigravity';

export interface UsageRecord {
    provider: Provider;
    /** Quota pool the request counts against (Antigravity: "gemini" or "third-party"). */
    pool?: string;
    ts: number;
    model: string;
    project: string;
    input: number;
    output: number;
    cacheWrite5m: number;
    cacheWrite1h: number;
    cacheRead: number;
    /** API-equivalent cost in USD. 0 when the provider has no public per-token price. */
    cost: number;
}

/** Keeps one record per key; a later copy with more output tokens replaces the earlier one. */
export class RecordStore {
    private byKey = new Map<string, UsageRecord>();
    private list: UsageRecord[] = [];
    private dirty = false;

    add(rec: UsageRecord, key?: string): boolean {
        if (key) {
            const existing = this.byKey.get(key);
            if (existing) {
                if (rec.output > existing.output) {
                    Object.assign(existing, rec);
                    this.dirty = true;
                    return true;
                }
                return false;
            }
            this.byKey.set(key, rec);
        }
        this.list.push(rec);
        this.dirty = true;
        return true;
    }

    /** Drops records older than cutoff. Returns true if anything was removed. */
    prune(cutoff: number): boolean {
        const before = this.list.length;
        this.list = this.list.filter(r => r.ts >= cutoff);
        if (this.list.length === before) { return false; }
        for (const [k, r] of this.byKey) {
            if (r.ts < cutoff) { this.byKey.delete(k); }
        }
        this.dirty = true;
        return true;
    }

    clear(): void {
        this.byKey.clear();
        this.list = [];
        this.dirty = true;
    }

    /** Records sorted by timestamp. */
    records(): readonly UsageRecord[] {
        if (this.dirty) {
            this.list.sort((a, b) => a.ts - b.ts);
            this.dirty = false;
        }
        return this.list;
    }
}

export function num(v: unknown): number {
    return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0;
}
