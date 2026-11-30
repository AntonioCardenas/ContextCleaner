// Real limit events written by the tools themselves. They are the only local
// ground truth about quotas: when a limit is hit, the usage in that window is
// 100% of the quota, and the message says exactly when the window resets.
//
// Claude Code writes a synthetic assistant message such as
//   "You've hit your 5-hour limit · resets 10pm (America/Tegucigalpa)"
// Antigravity's agent writes log lines such as
//   "... Individual quota reached. ... Resets in 4h12m12s."

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export type LimitPool = 'claude-session' | 'claude-week' | 'claude-model-week' | 'ag-gemini' | 'ag-third-party';

export interface LimitEvent {
    ts: number;
    pool: LimitPool;
    /** When the limit lifts, if the message said so. */
    resetAt?: number;
    message: string;
}

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function messageText(msg: Record<string, unknown>): string {
    const content = msg.content;
    if (typeof content === 'string') { return content; }
    if (Array.isArray(content)) {
        return content.map(c => (c && typeof c === 'object' && typeof (c as Record<string, unknown>).text === 'string' ? (c as Record<string, string>).text : '')).join(' ');
    }
    return '';
}

/** Parses a Claude Code log line into a limit event, if it is one. */
export function parseClaudeLimit(d: Record<string, unknown>, localTimeZone?: string): LimitEvent | undefined {
    const msg = d.message as Record<string, unknown> | undefined;
    if (!msg || typeof msg !== 'object') { return undefined; }
    const isError = d.isApiErrorMessage === true || d.error === 'rate_limit';
    if (!isError) { return undefined; }
    const text = messageText(msg).replace(/\s+/g, ' ').trim();
    if (!/limit/i.test(text)) { return undefined; }
    const ts = typeof d.timestamp === 'string' ? Date.parse(d.timestamp) : NaN;
    if (!Number.isFinite(ts)) { return undefined; }

    let pool: LimitPool;
    if (/5-hour|five-hour|session limit/i.test(text)) {
        pool = 'claude-session';
    } else if (/(opus|sonnet|fable|haiku|mythos)\b[^.]*\bweekly/i.test(text)) {
        pool = 'claude-model-week';
    } else if (/weekly|week limit/i.test(text)) {
        pool = 'claude-week';
    } else {
        return undefined;
    }
    return { ts, pool, resetAt: parseResetClock(text, ts, localTimeZone), message: text };
}

/**
 * Parses "resets 10pm", "resets 7:30am", "resets Thu 7am" or "resets Nov 27, 7am"
 * into a timestamp after `ts`. Gives up when the message names a time zone that
 * differs from the local one.
 */
export function parseResetClock(text: string, ts: number, localTimeZone?: string): number | undefined {
    const m = /resets\s+(?:at\s+)?([^()]+?)\s*(?:\(([^)]+)\))?\s*\.?$/i.exec(text);
    if (!m) { return undefined; }
    const zone = m[2]?.trim();
    if (zone && localTimeZone && zone !== localTimeZone) { return undefined; }
    const when = /^(?:(sun|mon|tue|wed|thu|fri|sat)[a-z]*,?\s+)?(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2}),?\s+(?:at\s+)?)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i.exec(m[1].trim());
    if (!when) { return undefined; }
    let hour = Number(when[4]) % 12;
    if (when[6].toLowerCase() === 'pm') { hour += 12; }
    const minute = when[5] ? Number(when[5]) : 0;

    const d = new Date(ts);
    d.setHours(hour, minute, 0, 0);
    if (when[2]) {
        d.setMonth(MONTHS.indexOf(when[2].toLowerCase()), Number(when[3]));
        if (d.getTime() <= ts) { d.setFullYear(d.getFullYear() + 1); }
    } else if (when[1]) {
        const target = WEEKDAYS.indexOf(when[1].toLowerCase());
        while (d.getDay() !== target || d.getTime() <= ts) { d.setDate(d.getDate() + 1); }
    } else if (d.getTime() <= ts) {
        d.setDate(d.getDate() + 1);
    }
    return d.getTime();
}

/** Parses "4h12m12s", "57m4s" or "30s" into milliseconds. */
export function parseDuration(text: string): number | undefined {
    const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+(?:\.\d+)?)s)?$/.exec(text.trim());
    if (!m || (!m[1] && !m[2] && !m[3])) { return undefined; }
    return (Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0)) * 1000;
}

/**
 * Parses an Antigravity agent log line (glog format, "E1130 00:25:10.298597 ...").
 * `fileDate` comes from the log file name (cli-YYYYMMDD_HHMMSS.log) and supplies the year.
 */
export function parseAntigravityLimit(line: string, fileDate: Date): LimitEvent | undefined {
    const m = /^[EWI](\d{2})(\d{2}) (\d{2}):(\d{2}):(\d{2})\.\d+\s.*?(Individual|Third-party) quota reached.*?Resets in ([\dhms.]+)/i.exec(line);
    if (!m) { return undefined; }
    const month = Number(m[1]) - 1;
    let year = fileDate.getFullYear();
    if (month < fileDate.getMonth()) { year += 1; }
    const ts = new Date(year, month, Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5])).getTime();
    const duration = parseDuration(m[7].replace(/\.$/, ''));
    return {
        ts,
        pool: m[6].toLowerCase() === 'individual' ? 'ag-gemini' : 'ag-third-party',
        resetAt: duration !== undefined ? ts + duration : undefined,
        message: `${m[6]} quota reached`,
    };
}

/** Removes repeats of the same limit (tools often log one limit several times). */
export function dedupeEvents(events: LimitEvent[]): LimitEvent[] {
    const sorted = [...events].sort((a, b) => a.ts - b.ts);
    const out: LimitEvent[] = [];
    for (const e of sorted) {
        const dup = out.find(o => o.pool === e.pool && (
            (o.resetAt !== undefined && e.resetAt !== undefined && Math.abs(o.resetAt - e.resetAt) < 5 * 60_000) ||
            (o.resetAt === undefined && Math.abs(o.ts - e.ts) < 60_000)
        ));
        if (!dup) { out.push(e); }
    }
    return out;
}

export const WINDOW_LENGTH: Record<LimitPool, number> = {
    'claude-session': 5 * HOUR,
    'claude-week': 7 * DAY,
    'claude-model-week': 7 * DAY,
    'ag-gemini': 5 * HOUR,
    'ag-third-party': 5 * HOUR,
};

/** The window that a limit event closed, when its reset time is known. */
export function windowOfEvent(e: LimitEvent): { start: number; end: number } | undefined {
    if (e.resetAt === undefined) { return undefined; }
    return { start: e.resetAt - WINDOW_LENGTH[e.pool], end: e.resetAt };
}

/** A limit that is still in effect at `now`. */
export function activeLimit(events: readonly LimitEvent[], pool: LimitPool, now: number): LimitEvent | undefined {
    return [...events].reverse().find(e => e.pool === pool && e.resetAt !== undefined && e.resetAt > now && e.ts <= now);
}

export interface Calibration {
    /** Usage (dollars or tokens) at the moment the limit was hit: the real quota size. */
    budget: number;
    event: LimitEvent;
}

/**
 * Learns the real quota from the most recent limit event of a pool. The first
 * event of that window marks when the limit was reached; the usage counted
 * from the window start up to that moment is the quota.
 */
export function calibrate(
    events: readonly LimitEvent[],
    pool: LimitPool,
    usageBetween: (start: number, end: number) => number,
    fallbackWindow: (e: LimitEvent) => { start: number; end: number } | undefined,
): Calibration | undefined {
    const ofPool = events.filter(e => e.pool === pool).sort((a, b) => a.ts - b.ts);
    for (let i = ofPool.length - 1; i >= 0; i--) {
        const latest = ofPool[i];
        const win = windowOfEvent(latest) ?? fallbackWindow(latest);
        if (!win) { continue; }
        const first = ofPool.find(e => e.ts >= win.start && e.ts <= latest.ts) ?? latest;
        const budget = usageBetween(win.start, first.ts);
        if (budget > 0) { return { budget, event: first }; }
    }
    return undefined;
}
