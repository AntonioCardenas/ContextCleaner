// Turns usage records into the numbers shown in the status bar and panel:
// the current 5-hour session, the current week, today, and per-model,
// per-project and per-day breakdowns.
import { UsageRecord } from './records';
import { priceFor } from './pricing';

const HOUR = 3_600_000;

export interface Totals {
    input: number;
    output: number;
    cacheWrite5m: number;
    cacheWrite1h: number;
    cacheRead: number;
    cost: number;
    /** The metric the meters use: dollars for Claude Code, input plus output tokens for Antigravity. */
    value: number;
    requests: number;
}

export type Metric = 'cost' | 'tokens';

export function metricOf(r: UsageRecord, metric: Metric): number {
    return metric === 'cost' ? r.cost : r.input + r.output;
}

export interface UsageSummary {
    generatedAt: number;
    session?: { start: number; end: number; totals: Totals };
    week: { start: number; end: number; totals: Totals };
    today: Totals;
    byModel: { model: string; totals: Totals; approximate: boolean }[];
    byProject: { project: string; totals: Totals }[];
    days: { date: string; cost: number; tokens: number; value: number }[];
    lastActivity?: number;
}

export interface WindowOptions {
    /** 0 = Sunday ... 6 = Saturday. */
    weeklyResetDay: number;
    weeklyResetHour: number;
    sessionHours?: number;
    dayCount?: number;
    metric?: Metric;
    /** Exact current session window, when a tool reported it (overrides the heuristic). */
    sessionWindow?: { start: number; end: number };
    /** Exact current week window, when a tool reported it. */
    weekWindow?: { start: number; end: number };
}

export const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

export function emptyTotals(): Totals {
    return { input: 0, output: 0, cacheWrite5m: 0, cacheWrite1h: 0, cacheRead: 0, cost: 0, value: 0, requests: 0 };
}

export function addTo(t: Totals, r: UsageRecord, metric: Metric = 'cost'): void {
    t.value += metricOf(r, metric);
    t.input += r.input;
    t.output += r.output;
    t.cacheWrite5m += r.cacheWrite5m;
    t.cacheWrite1h += r.cacheWrite1h;
    t.cacheRead += r.cacheRead;
    t.cost += r.cost;
    t.requests += 1;
}

export function totalTokens(t: Totals): number {
    return t.input + t.output + t.cacheWrite5m + t.cacheWrite1h + t.cacheRead;
}

export function floorToHour(ts: number): number {
    const d = new Date(ts);
    d.setMinutes(0, 0, 0);
    return d.getTime();
}

/** Start of the most recent weekly reset at or before `now`, in local time. */
export function weekStart(now: number, resetDay: number, resetHour: number): number {
    const d = new Date(now);
    d.setHours(resetHour, 0, 0, 0);
    const back = (d.getDay() - resetDay + 7) % 7;
    d.setDate(d.getDate() - back);
    if (d.getTime() > now) { d.setDate(d.getDate() - 7); }
    return d.getTime();
}

function addDays(ts: number, days: number): number {
    const d = new Date(ts);
    d.setDate(d.getDate() + days);
    return d.getTime();
}

export function localDateKey(ts: number): string {
    const d = new Date(ts);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
}

/**
 * Finds the active 5-hour session. A session starts at the hour of the first
 * request after the previous session ended, like Claude's usage windows.
 */
export function activeSession(records: readonly UsageRecord[], now: number, hours = 5): { start: number; end: number } | undefined {
    let start: number | undefined;
    for (const r of records) {
        if (r.ts > now) { break; }
        if (start === undefined || r.ts >= start + hours * HOUR) {
            start = floorToHour(r.ts);
        }
    }
    if (start === undefined) { return undefined; }
    const end = start + hours * HOUR;
    return now < end ? { start, end } : undefined;
}

/** Records must be sorted by timestamp. */
export function summarize(records: readonly UsageRecord[], now: number, opts: WindowOptions): UsageSummary {
    const sessionHours = opts.sessionHours ?? 5;
    const dayCount = opts.dayCount ?? 14;
    const metric = opts.metric ?? 'cost';
    const add = (t: Totals, r: UsageRecord) => addTo(t, r, metric);

    const anchoredWeek = opts.weekWindow && opts.weekWindow.start <= now && now < opts.weekWindow.end ? opts.weekWindow : undefined;
    const wStart = anchoredWeek?.start ?? weekStart(now, opts.weeklyResetDay, opts.weeklyResetHour);
    const wEnd = anchoredWeek?.end ?? addDays(wStart, 7);
    const week = { start: wStart, end: wEnd, totals: emptyTotals() };

    const anchoredSession = opts.sessionWindow && opts.sessionWindow.start <= now && now < opts.sessionWindow.end ? opts.sessionWindow : undefined;
    const sessionWindow = anchoredSession ?? activeSession(records, now, sessionHours);
    const session = sessionWindow ? { ...sessionWindow, totals: emptyTotals() } : undefined;

    const todayKey = localDateKey(now);
    const today = emptyTotals();

    const dayKeys: string[] = [];
    const dayStart = new Date(now);
    dayStart.setHours(0, 0, 0, 0);
    for (let i = dayCount - 1; i >= 0; i--) {
        dayKeys.push(localDateKey(addDays(dayStart.getTime(), -i)));
    }
    const dayMap = new Map(dayKeys.map(k => [k, { date: k, cost: 0, tokens: 0, value: 0 }]));

    const models = new Map<string, Totals>();
    const projects = new Map<string, Totals>();

    for (const r of records) {
        if (r.ts > now) { continue; }
        const key = localDateKey(r.ts);
        const day = dayMap.get(key);
        if (day) {
            day.cost += r.cost;
            day.value += metricOf(r, metric);
            day.tokens += r.input + r.output + r.cacheWrite5m + r.cacheWrite1h + r.cacheRead;
        }
        if (key === todayKey) { add(today, r); }
        if (session && r.ts >= session.start && r.ts < session.end) { add(session.totals, r); }
        if (r.ts >= wStart && r.ts < wEnd) {
            add(week.totals, r);
            if (!models.has(r.model)) { models.set(r.model, emptyTotals()); }
            add(models.get(r.model)!, r);
            if (!projects.has(r.project)) { projects.set(r.project, emptyTotals()); }
            add(projects.get(r.project)!, r);
        }
    }

    const byModel = [...models.entries()]
        .map(([model, totals]) => ({ model, totals, approximate: metric === 'cost' && (priceFor(model)?.approximate ?? true) }))
        .sort((a, b) => b.totals.value - a.totals.value || b.totals.requests - a.totals.requests);
    const byProject = [...projects.entries()]
        .map(([project, totals]) => ({ project, totals }))
        .sort((a, b) => b.totals.value - a.totals.value || b.totals.requests - a.totals.requests);

    return {
        generatedAt: now,
        session,
        week,
        today,
        byModel,
        byProject,
        days: [...dayMap.values()],
        lastActivity: records.length ? records[records.length - 1].ts : undefined,
    };
}

export type PlanId = 'pro' | 'max5x' | 'max20x' | 'api' | 'custom';

/**
 * Rough API-equivalent dollar budgets per Claude plan. Anthropic does not
 * publish subscription quotas in dollars and does not store them locally, so
 * these are only a starting point until a real limit event calibrates them.
 */
// Pro's 5-hour figure comes from a measured Pro limit event (about $52 of
// API-equivalent usage at November 2026 prices); the others scale by plan size.
export const PLAN_PRESETS: Record<'pro' | 'max5x' | 'max20x', { session: number; week: number }> = {
    pro: { session: 50, week: 350 },
    max5x: { session: 250, week: 1750 },
    max20x: { session: 1000, week: 7000 },
};

/** Where a budget number came from, from most to least reliable. */
export type BudgetSource = 'limit-event' | 'manual' | 'plan-estimate' | 'none';

export interface Budget {
    value?: number;
    source: BudgetSource;
    /** For limit-event budgets: when the limit was hit. */
    learnedAt?: number;
    /** A budget from settings that is older than the learned limit, so it is not used. */
    ignoredManual?: number;
}

export function percent(value: number, budget: number | undefined): number | undefined {
    if (!budget || budget <= 0) { return undefined; }
    return Math.round((value / budget) * 100);
}
