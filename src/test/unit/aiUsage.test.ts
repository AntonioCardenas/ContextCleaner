import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { activeSession, summarize, weekStart } from '../../aiUsage/aggregate';
import { ClaudeSource, parseClaudeUsage } from '../../aiUsage/claudeSource';
import { calibrate, LimitEvent, parseAntigravityLimit, parseClaudeLimit, parseDuration } from '../../aiUsage/limits';
import { buildClaudeView, UsageSettings } from '../../aiUsage/model';
import { renderUsageHtml } from '../../aiUsage/panelHtml';
import { costOf, normalizeModelId, priceFor } from '../../aiUsage/pricing';
import { UsageRecord } from '../../aiUsage/records';

const HOUR = 3_600_000;

function line(id: string, ts: string, usage: Record<string, unknown>, model = 'claude-opus-5-5'): string {
    return JSON.stringify({ type: 'assistant', timestamp: ts, requestId: `req_${id}`, cwd: '/work/my-app', message: { id: `msg_${id}`, model, usage } }) + '\n';
}

test('cache writes are not double counted', () => {
    const rec = parseClaudeUsage(JSON.parse(line('1', '2026-11-30T10:00:00Z', {
        input_tokens: 10, output_tokens: 20, cache_read_input_tokens: 1000,
        cache_creation_input_tokens: 100, cache_creation: { ephemeral_1h_input_tokens: 60, ephemeral_5m_input_tokens: 40 },
    })), 'x')!;
    assert.equal(rec.cacheWrite1h + rec.cacheWrite5m, 100);
    assert.equal(rec.cacheWrite1h, 60);
    assert.equal(rec.project, 'my-app');
});

test('prices match the published table', () => {
    const M = 1_000_000;
    const zero = { input: 0, output: 0, cacheWrite5m: 0, cacheWrite1h: 0, cacheRead: 0 };
    assert.equal(costOf('claude-opus-5-5', { ...zero, input: M }), 4);
    assert.equal(costOf('claude-opus-5-5', { ...zero, output: M }), 20);
    assert.equal(costOf('claude-opus-5-5', { ...zero, cacheWrite5m: M }), 5);
    assert.equal(costOf('claude-opus-5-5', { ...zero, cacheWrite1h: M }), 8);
    assert.ok(Math.abs(costOf('claude-opus-5-5', { ...zero, cacheRead: M }) - 0.2) < 1e-9);
    assert.ok(Math.abs(costOf('claude-sonnet-5-5', { ...zero, cacheRead: M }) - 0.1) < 1e-9);
    assert.equal(costOf('claude-opus-4-1-20250805', { ...zero, input: M }), 15);
    // Haiku 5.5 charges more when the prompt is over 100K tokens.
    assert.ok(Math.abs(costOf('claude-haiku-5-5', { ...zero, input: 50_000 }) - 0.005) < 1e-9);
    assert.ok(Math.abs(costOf('claude-haiku-5-5', { ...zero, input: 200_000 }) - 0.1) < 1e-9);
    assert.equal(normalizeModelId('us.anthropic.claude-sonnet-4-5-20250929-v1:0'), 'claude-sonnet-4-5');
    assert.equal(priceFor('claude-opus-9-9')?.approximate, true);
    assert.equal(priceFor('gpt-5'), undefined);
});

test('log reader de-duplicates, reads incrementally and waits for complete lines', async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-claude-'));
    const projects = path.join(root, 'projects');
    const file = path.join(projects, '-work-my-app', 'session.jsonl');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const now = Date.parse('2026-11-30T12:00:00Z');
    const u = { input_tokens: 5, output_tokens: 100, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
    fs.writeFileSync(file, line('a', '2026-11-30T10:00:00Z', u) + line('a', '2026-11-30T10:00:00Z', u) + line('b', '2026-11-30T10:05:00Z', u));

    const src = new ClaudeSource([projects]);
    await src.refresh(now);
    assert.equal(src.records().length, 2, 'duplicate lines for one response count once');
    const firstBytes = src.bytesRead;
    assert.ok(firstBytes > 0);

    await src.refresh(now);
    assert.equal(src.bytesRead, 0, 'nothing new, nothing read');

    const next = line('c', '2026-11-30T10:10:00Z', u);
    fs.appendFileSync(file, next.slice(0, 40));
    await src.refresh(now);
    assert.equal(src.records().length, 2, 'half-written line is not counted');
    fs.appendFileSync(file, next.slice(40));
    await src.refresh(now);
    assert.equal(src.records().length, 3);
    assert.ok(src.bytesRead <= next.length, 'second pass reads only the appended bytes');
    fs.rmSync(root, { recursive: true, force: true });
});

test('parses Claude Code limit messages with the reported reset time', () => {
    const ts = new Date(2026, 10, 20, 21, 6, 56).getTime();
    const e = parseClaudeLimit({
        type: 'assistant', timestamp: new Date(ts).toISOString(), isApiErrorMessage: true, error: 'rate_limit',
        message: { model: '<synthetic>', content: [{ type: 'text', text: 'You\'ve hit your 5-hour limit · resets 10pm (America/Tegucigalpa)' }] },
    })!;
    assert.equal(e.pool, 'claude-session');
    assert.equal(new Date(e.resetAt!).getHours(), 22);
    assert.equal(e.resetAt! - ts, (53 * 60 + 4) * 1000);

    const weekly = parseClaudeLimit({
        timestamp: new Date(ts).toISOString(), isApiErrorMessage: true,
        message: { content: 'You\'ve hit your weekly limit · resets Thu 7am' },
    })!;
    assert.equal(weekly.pool, 'claude-week');
    assert.equal(new Date(weekly.resetAt!).getDay(), 4);
    assert.equal(new Date(weekly.resetAt!).getHours(), 7);

    assert.equal(parseClaudeLimit({ timestamp: new Date(ts).toISOString(), message: { content: 'normal text' } }), undefined);
    // A different time zone than the local one is not guessed.
    const otherZone = parseClaudeLimit({
        timestamp: new Date(ts).toISOString(), isApiErrorMessage: true,
        message: { content: 'You\'ve hit your 5-hour limit · resets 10pm (Asia/Tokyo)' },
    }, 'America/Tegucigalpa')!;
    assert.equal(otherZone.resetAt, undefined);
});

test('parses Antigravity quota log lines', () => {
    const line = 'E1130 00:25:10.298597    3784 errorreport.go:282] agent executor error: generating and executing: transport error (ResourceExhausted, HTTP 429): Individual quota reached. Please upgrade your subscription to increase your limits. Resets in 4h12m12s.: RESOURCE_EXHAUSTED';
    const e = parseAntigravityLimit(line, new Date(2026, 10, 29, 23, 0, 0))!;
    assert.equal(e.pool, 'ag-gemini');
    assert.equal(e.ts, new Date(2026, 10, 30, 0, 25, 10).getTime());
    assert.equal(e.resetAt! - e.ts, parseDuration('4h12m12s'));
    const third = parseAntigravityLimit(line.replace('Individual', 'Third-party'), new Date(2026, 10, 29))!;
    assert.equal(third.pool, 'ag-third-party');
    assert.equal(parseDuration('57m4s'), (57 * 60 + 4) * 1000);
});

function rec(ts: number, cost: number): UsageRecord {
    return { provider: 'claude', ts, model: 'claude-opus-5-5', project: 'p', input: 0, output: 1, cacheWrite5m: 0, cacheWrite1h: 0, cacheRead: 0, cost };
}

test('calibration learns the quota from the first limit event of the window', () => {
    const start = new Date(2026, 10, 20, 17, 0, 0).getTime();
    const records = [rec(start + 10 * 60_000, 20), rec(start + 2 * HOUR, 30), rec(start + 4 * HOUR, 5)];
    const events: LimitEvent[] = [
        { pool: 'claude-session', ts: start + 3 * HOUR, resetAt: start + 5 * HOUR, message: '' },
        { pool: 'claude-session', ts: start + 4.5 * HOUR, resetAt: start + 5 * HOUR, message: '' },
    ];
    const sum = (a: number, b: number) => records.filter(r => r.ts >= a && r.ts <= b).reduce((s, r) => s + r.cost, 0);
    const cal = calibrate(events, 'claude-session', sum, () => undefined)!;
    assert.equal(cal.budget, 50);
    assert.equal(cal.event.ts, start + 3 * HOUR);
});

test('budget priority: the most recent information wins', () => {
    const start = new Date(2026, 10, 20, 17, 0, 0).getTime();
    const records = [rec(start + HOUR, 40)];
    const events: LimitEvent[] = [{ pool: 'claude-session', ts: start + 2 * HOUR, resetAt: start + 5 * HOUR, message: '' }];
    const base: UsageSettings = { plan: 'pro', sessionBudgetUsd: 0, weeklyBudgetUsd: 0, weeklyResetDay: 'thursday', weeklyResetHour: 7 };
    const now = start + 3 * HOUR;

    const learned = buildClaudeView({ records, events }, base, now);
    assert.equal(learned.sessionBudget.source, 'limit-event');
    assert.equal(learned.sessionBudget.value, 40);
    assert.equal(learned.sessionExact, true);
    assert.ok(learned.activeLimit);

    // A hand-set budget with no timestamp (for example from an older version) does not override a real limit.
    const stale = buildClaudeView({ records, events }, { ...base, sessionBudgetUsd: 20 }, now);
    assert.equal(stale.sessionBudget.source, 'limit-event');
    assert.equal(stale.sessionBudget.value, 40);
    assert.equal(stale.sessionBudget.ignoredManual, 20);

    // A budget set with the calibrate command after the limit wins.
    const newer = buildClaudeView({ records, events }, { ...base, sessionBudgetUsd: 75, sessionBudgetSetAt: start + 2.5 * HOUR }, now);
    assert.equal(newer.sessionBudget.source, 'manual');
    assert.equal(newer.sessionBudget.value, 75);

    // Without any limit event, a hand-set budget beats the plan estimate.
    const manualOnly = buildClaudeView({ records, events: [] }, { ...base, sessionBudgetUsd: 75 }, now);
    assert.equal(manualOnly.sessionBudget.source, 'manual');

    const estimate = buildClaudeView({ records, events: [] }, base, now);
    assert.equal(estimate.sessionBudget.source, 'plan-estimate');
    assert.equal(estimate.weekBudget?.source, 'plan-estimate');

    const api = buildClaudeView({ records, events }, { ...base, plan: 'api' }, now);
    assert.equal(api.sessionBudget.value, undefined);
});

test('windows: 5-hour sessions and weekly resets', () => {
    const t = (h: number, m = 0) => new Date(2026, 10, 30, h, m).getTime();
    const records = [rec(t(9, 20), 1), rec(t(10), 1), rec(t(15, 30), 1)];
    assert.deepEqual(activeSession(records, t(16)), { start: t(15), end: t(20) });
    assert.equal(activeSession(records, t(21)), undefined);

    // Monday Nov 30 2026; weekly reset Thursday 07:00 -> last reset Thursday Nov 26.
    const ws = weekStart(t(12), 4, 7);
    assert.equal(ws, new Date(2026, 10, 26, 7, 0).getTime());

    const s = summarize(records, t(16), { weeklyResetDay: 4, weeklyResetHour: 7 });
    assert.equal(s.session?.totals.cost, 1);
    assert.equal(s.week.totals.requests, 3);
    assert.equal(s.today.requests, 3);
    assert.equal(s.days.length, 14);
});

test('panel HTML is mobile first, theme-aware and free of emoji', () => {
    const start = new Date(2026, 10, 20, 17, 0, 0).getTime();
    const records = [rec(start + HOUR, 40)];
    const base: UsageSettings = { plan: 'pro', sessionBudgetUsd: 0, weeklyBudgetUsd: 0, weeklyResetDay: 'thursday', weeklyResetHour: 7 };
    const view = { generatedAt: start + 3 * HOUR, providers: [buildClaudeView({ records, events: [] }, base, start + 3 * HOUR)] };
    const opts = { nonce: 'n', cspSource: 'vscode-resource:', pricesAsOf: '2026-11-30', planLabel: 'Claude Pro', claudeRoots: ['/x'], hasClaudeLogs: true };
    for (const html of [renderUsageHtml(view, opts), renderUsageHtml({ generatedAt: Date.now(), providers: [] }, opts)]) {
        assert.ok(html.includes('container-type: inline-size'), 'layout follows the panel width');
        assert.ok(html.includes('@container (min-width: 520px)'), 'wider layouts are added on top of the narrow base');
        assert.ok(html.includes("script-src 'nonce-n'"), 'strict content security policy');
        assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html), 'no emoji');
    }
    assert.ok(renderUsageHtml(view, opts).includes('role="progressbar"'));
});
