// Combines usage sources, limit events and settings into what the UI shows.
// No vscode import, so it can be checked against real logs from plain Node.
import { Budget, DAY_NAMES, emptyTotals, Metric, metricOf, PLAN_PRESETS, PlanId, summarize, UsageSummary } from './aggregate';
import { activeLimit, calibrate, LimitEvent, LimitPool, windowOfEvent } from './limits';
import { UsageRecord } from './records';

const DAY = 86_400_000;

export interface UsageSettings {
    plan: PlanId;
    sessionBudgetUsd: number;
    weeklyBudgetUsd: number;
    /** "auto" learns the reset from Claude's weekly limit message, falling back to Monday 00:00. */
    weeklyResetDay: string;
    weeklyResetHour: number;
    /** When the budgets were last set with the calibrate command. Hand-edited values have no timestamp. */
    sessionBudgetSetAt?: number;
    weeklyBudgetSetAt?: number;
}

export interface ProviderView {
    id: 'claude' | 'antigravity-gemini' | 'antigravity-third-party';
    title: string;
    metric: Metric;
    summary: UsageSummary;
    sessionBudget: Budget;
    weekBudget?: Budget;
    /** A limit currently in effect, as reported by the tool. */
    activeLimit?: LimitEvent;
    /** True when the session window comes from a reset time the tool reported. */
    sessionExact: boolean;
    weekExact: boolean;
    weekResetLabel?: string;
}

export interface UsageView {
    generatedAt: number;
    providers: ProviderView[];
    antigravityIde?: { today: number; last7Days: number };
}

export interface SourceData {
    records: readonly UsageRecord[];
    events: readonly LimitEvent[];
}

function usageBetween(records: readonly UsageRecord[], metric: Metric) {
    return (start: number, end: number) => records.reduce((sum, r) => (r.ts >= start && r.ts <= end ? sum + metricOf(r, metric) : sum), 0);
}

/** The recurring weekly window that contains `now`, derived from a known reset time. */
function weekContaining(resetAt: number, now: number): { start: number; end: number } {
    const end = new Date(resetAt);
    while (end.getTime() <= now) { end.setDate(end.getDate() + 7); }
    while (end.getTime() - 7 * DAY > now) { end.setDate(end.getDate() - 7); }
    const start = new Date(end);
    start.setDate(start.getDate() - 7);
    return { start: start.getTime(), end: end.getTime() };
}

function latest(events: readonly LimitEvent[], pool: LimitPool): LimitEvent | undefined {
    return [...events].filter(e => e.pool === pool).sort((a, b) => b.ts - a.ts)[0];
}

export function buildClaudeView(data: SourceData, settings: UsageSettings, now: number): ProviderView {
    const { records, events } = data;
    const metric: Metric = 'cost';

    // Weekly window: an explicit setting wins; "auto" uses the reset time from a weekly limit message.
    const weekEvent = latest(events, 'claude-week');
    const auto = settings.weeklyResetDay === 'auto';
    const dayIndex = auto ? 1 : Math.max(0, DAY_NAMES.indexOf(settings.weeklyResetDay));
    const weekWindow = auto && weekEvent?.resetAt !== undefined ? weekContaining(weekEvent.resetAt, now) : undefined;

    const sessionLimit = activeLimit(events, 'claude-session', now);
    const sessionWindow = sessionLimit ? windowOfEvent(sessionLimit) : undefined;

    const summary = summarize(records, now, {
        weeklyResetDay: dayIndex,
        weeklyResetHour: auto ? 0 : settings.weeklyResetHour,
        metric,
        sessionWindow,
        weekWindow,
    });

    const sum = usageBetween(records, metric);
    const sessionCal = calibrate(events, 'claude-session', sum, e => {
        // Without a reset time, assume the window started at the hour of the first request in the 5 hours before the event.
        const first = records.find(r => r.ts >= e.ts - 5 * 3_600_000 && r.ts <= e.ts);
        if (!first) { return undefined; }
        const start = new Date(first.ts);
        start.setMinutes(0, 0, 0);
        return { start: start.getTime(), end: start.getTime() + 5 * 3_600_000 };
    });
    const weekCal = calibrate(events, 'claude-week', sum, () => undefined);

    const preset = settings.plan === 'pro' || settings.plan === 'max5x' || settings.plan === 'max20x' ? PLAN_PRESETS[settings.plan] : undefined;
    // The most recent real information wins: a budget set with the calibrate
    // command after the last limit event, otherwise the learned limit, then a
    // hand-set budget, then the plan estimate.
    const pick = (cal: typeof sessionCal, manual: number, manualSetAt: number | undefined, estimate: number | undefined): Budget => {
        if (settings.plan === 'api') { return { source: 'none' }; }
        if (manual > 0 && (!cal || (manualSetAt !== undefined && manualSetAt > cal.event.ts))) {
            return { value: manual, source: 'manual' };
        }
        if (cal) {
            return { value: cal.budget, source: 'limit-event', learnedAt: cal.event.ts, ignoredManual: manual > 0 ? manual : undefined };
        }
        if (estimate !== undefined) { return { value: estimate, source: 'plan-estimate' }; }
        return { source: 'none' };
    };

    const sessionBudget = pick(sessionCal, settings.sessionBudgetUsd, settings.sessionBudgetSetAt, preset?.session);
    // Until a weekly limit is seen, scale the weekly estimate by what the
    // 5-hour quota turned out to be compared with the plan estimate.
    let weekEstimate = preset?.week;
    if (preset && sessionBudget.value !== undefined && sessionBudget.source !== 'plan-estimate') {
        weekEstimate = preset.week * (sessionBudget.value / preset.session);
    }

    const weekLimit = activeLimit(events, 'claude-week', now);
    const weekStartDate = new Date(summary.week.end);
    const weekResetLabel = `${weekStartDate.toLocaleDateString(undefined, { weekday: 'long' })} ${weekStartDate.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;

    return {
        id: 'claude',
        title: 'Claude Code',
        metric,
        summary,
        sessionBudget,
        weekBudget: pick(weekCal, settings.weeklyBudgetUsd, settings.weeklyBudgetSetAt, weekEstimate),
        activeLimit: sessionLimit ?? weekLimit,
        sessionExact: !!sessionWindow,
        weekExact: !!weekWindow || !auto,
        weekResetLabel: auto && !weekWindow ? `${weekResetLabel} (assumed; set your reset day in settings)` : weekResetLabel,
    };
}

export function buildAntigravityViews(data: SourceData, now: number): ProviderView[] {
    const pools: { pool: 'gemini' | 'third-party'; limitPool: LimitPool; id: ProviderView['id']; title: string }[] = [
        { pool: 'gemini', limitPool: 'ag-gemini', id: 'antigravity-gemini', title: 'Antigravity: Gemini models' },
        { pool: 'third-party', limitPool: 'ag-third-party', id: 'antigravity-third-party', title: 'Antigravity: Claude and other models' },
    ];
    const views: ProviderView[] = [];
    for (const p of pools) {
        const records = data.records.filter(r => r.pool === p.pool);
        const events = data.events.filter(e => e.pool === p.limitPool);
        if (records.length === 0 && events.length === 0) { continue; }
        const metric: Metric = 'tokens';
        const limit = activeLimit(events, p.limitPool, now);
        const sessionWindow = limit ? windowOfEvent(limit) : undefined;
        const summary = summarize(records, now, { weeklyResetDay: 1, weeklyResetHour: 0, metric, sessionWindow });
        const cal = calibrate(events, p.limitPool, usageBetween(records, metric), () => undefined);
        views.push({
            id: p.id,
            title: p.title,
            metric,
            summary,
            sessionBudget: cal ? { value: cal.budget, source: 'limit-event', learnedAt: cal.event.ts } : { source: 'none' },
            activeLimit: limit,
            sessionExact: !!sessionWindow,
            weekExact: false,
        });
    }
    return views;
}

export function ideResponseCounts(times: number[], now: number): { today: number; last7Days: number } {
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    return {
        today: times.filter(t => t >= startOfDay.getTime() && t <= now).length,
        last7Days: times.filter(t => t >= now - 7 * DAY && t <= now).length,
    };
}

export function emptySummary(now: number): UsageSummary {
    return {
        generatedAt: now,
        week: { start: now, end: now, totals: emptyTotals() },
        today: emptyTotals(),
        byModel: [],
        byProject: [],
        days: [],
    };
}
