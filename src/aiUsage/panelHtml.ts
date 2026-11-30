// HTML for the AI Usage webview. Pure function so it can be rendered outside
// VS Code (tests, screenshots). No external resources, no emojis.
//
// Mobile first: the base styles target a narrow column (a sidebar or a split
// editor, around 280-360px). Container queries add columns and tables as the
// panel gets wider, so the layout follows the panel's own width, not the window's.
import { Budget, Metric, percent, Totals, totalTokens } from './aggregate';
import { ProviderView, UsageView } from './model';

export interface PanelOptions {
    nonce: string;
    cspSource: string;
    pricesAsOf: string;
    planLabel: string;
    claudeRoots: string[];
    hasClaudeLogs: boolean;
}

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export function fmtTokens(n: number): string {
    if (n >= 1e9) { return `${(n / 1e9).toFixed(2)}B`; }
    if (n >= 1e6) { return `${(n / 1e6).toFixed(1)}M`; }
    if (n >= 1e3) { return `${(n / 1e3).toFixed(1)}K`; }
    return String(Math.round(n));
}

export function fmtUsd(n: number): string {
    return n >= 100 ? `$${n.toFixed(0)}` : `$${n.toFixed(2)}`;
}

export function fmtDuration(ms: number): string {
    const mins = Math.max(0, Math.round(ms / 60000));
    const d = Math.floor(mins / 1440);
    const h = Math.floor((mins % 1440) / 60);
    const m = mins % 60;
    if (d > 0) { return `${d}d ${h}h`; }
    if (h > 0) { return `${h}h ${m}m`; }
    return `${m}m`;
}

function fmtTime(ts: number): string {
    return new Date(ts).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

function fmtDayTime(ts: number): string {
    return new Date(ts).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' });
}

function fmtDate(ts: number): string {
    return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function fmtValue(v: number, metric: Metric): string {
    return metric === 'cost' ? fmtUsd(v) : `${fmtTokens(v)} tokens`;
}

/** Short value for tight spaces: "$3.20" or "1.2M". */
function fmtShort(v: number, metric: Metric): string {
    return metric === 'cost' ? fmtUsd(v) : fmtTokens(v);
}

export function budgetBadge(b: Budget | undefined): string {
    switch (b?.source) {
        case 'limit-event': return `Learned from your limit, ${fmtDate(b.learnedAt!)}`;
        case 'manual': return 'Your budget';
        case 'plan-estimate': return 'Plan estimate';
        default: return '';
    }
}

function level(pct: number | undefined): '' | 'warn' | 'crit' {
    if (pct === undefined) { return ''; }
    return pct >= 95 ? 'crit' : pct >= 80 ? 'warn' : '';
}

interface MeterInput {
    title: string;
    value: number;
    metric: Metric;
    budget?: Budget;
    resetText: string;
    exact?: boolean;
    empty?: string;
}

function meter(m: MeterInput): string {
    const pct = percent(m.value, m.budget?.value);
    const lvl = level(pct);
    const badge = budgetBadge(m.budget);
    const big = m.empty
        ? `<p class="big muted">${esc(m.empty)}</p>`
        : `<p class="big ${lvl}">${pct === undefined ? esc(fmtShort(m.value, m.metric)) : `${pct}<span class="unit">%</span>`}</p>`;
    const bar = pct === undefined || m.empty ? '' : `
      <div class="bar" role="progressbar" aria-label="${esc(m.title)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(pct, 100)}">
        <span class="fill ${lvl}" style="width:${Math.min(100, pct)}%"></span>
      </div>`;
    let detail = '';
    if (!m.empty) {
        detail = pct === undefined
            ? `<p class="line">${m.metric === 'cost' ? 'API-equivalent cost' : 'Input plus output tokens'}</p>`
            : `<p class="line"><b>${esc(fmtShort(m.value, m.metric))}</b> of ${esc(fmtShort(m.budget!.value!, m.metric))}${m.metric === 'tokens' ? ' tokens' : ''}</p>`;
    }
    const hint = !m.empty && pct === undefined && m.metric === 'tokens'
        ? '<p class="note">A percentage appears after the first time this quota is reached.</p>' : '';
    const ignored = m.budget?.ignoredManual
        ? `<p class="note">Your budget setting of ${esc(fmtValue(m.budget.ignoredManual, m.metric))} is older than this limit, so it is not used.</p>` : '';
    return `
      <article class="card meter">
        <header class="meter-head"><h3>${esc(m.title)}</h3>${m.exact ? '<span class="tag ok" title="Window times come from the tool itself">Exact window</span>' : ''}</header>
        ${big}${bar}${detail}
        <p class="line muted">${esc(m.resetText)}</p>
        ${badge ? `<p class="source ${m.budget?.source === 'plan-estimate' ? 'weak' : ''}">${esc(badge)}</p>` : ''}
        ${hint}${ignored}
      </article>`;
}

function stat(label: string, value: string): string {
    return `<div class="stat"><span class="stat-label">${esc(label)}</span><span class="stat-value">${esc(value)}</span></div>`;
}

function chart(p: ProviderView): string {
    const days = p.summary.days;
    if (days.length === 0) { return ''; }
    const max = Math.max(...days.map(d => d.value), 0);
    const total = days.reduce((a, d) => a + d.value, 0);
    const peak = days.reduce((a, d) => (d.value > a.value ? d : a), days[0]);
    const bars = days.map((d, i) => {
        const h = max > 0 && d.value > 0 ? Math.max(4, Math.round((d.value / max) * 100)) : 0;
        const today = i === days.length - 1;
        return `<li class="day${today ? ' today' : ''}" title="${esc(d.date)}: ${esc(fmtValue(d.value, p.metric))}">
            <span class="col"><span class="colbar" style="height:${h}%"></span></span>
            <span class="daylabel">${d.date.slice(8).replace(/^0/, '')}</span></li>`;
    }).join('');
    const summary = max > 0
        ? `${fmtShort(total, p.metric)}${p.metric === 'tokens' ? ' tokens' : ''} in 14 days. Peak ${fmtShort(peak.value, p.metric)} on ${fmtDate(Date.parse(`${peak.date}T12:00:00`))}.`
        : 'No usage in the last 14 days.';
    return `
      <details class="card block" open>
        <summary><h3>Last 14 days</h3><span class="summary-meta">${p.metric === 'cost' ? 'Cost per day' : 'Tokens per day'}</span></summary>
        <p class="line muted">${esc(summary)}</p>
        <ol class="chart" aria-label="${esc(summary)}">${bars}</ol>
      </details>`;
}

function breakdown(title: string, nameHeader: string, rows: { name: string; totals: Totals; note?: string }[], metric: Metric, open: boolean): string {
    if (rows.length === 0) { return ''; }
    const max = Math.max(...rows.map(r => r.totals.value), 0);
    const cost = metric === 'cost';
    const items = rows.map(r => {
        const share = max > 0 ? Math.max(2, Math.round((r.totals.value / max) * 100)) : 0;
        const cacheWrite = r.totals.cacheWrite5m + r.totals.cacheWrite1h;
        return `<li class="item">
            <span class="name">${esc(r.name)}${r.note ? ` <span class="tag">${esc(r.note)}</span>` : ''}</span>
            <span class="val">${esc(fmtShort(r.totals.value, metric))}</span>
            <span class="share"><span style="width:${share}%"></span></span>
            <span class="compact muted">${r.totals.requests} requests, ${fmtTokens(r.totals.input)} in, ${fmtTokens(r.totals.output)} out, ${fmtTokens(r.totals.cacheRead)} cache read</span>
            <span class="cell c-req">${r.totals.requests}</span>
            <span class="cell c-in">${fmtTokens(r.totals.input)}</span>
            <span class="cell c-out">${fmtTokens(r.totals.output)}</span>
            ${cost ? `<span class="cell c-cw">${fmtTokens(cacheWrite)}</span>` : ''}
            <span class="cell c-cr">${fmtTokens(r.totals.cacheRead)}</span>
          </li>`;
    }).join('');
    const head = `<li class="item head" aria-hidden="true">
        <span class="name">${esc(nameHeader)}</span><span class="val">${cost ? 'Cost' : 'Tokens'}</span>
        <span class="cell c-req">Requests</span><span class="cell c-in">Input</span><span class="cell c-out">Output</span>
        ${cost ? '<span class="cell c-cw">Cache write</span>' : ''}<span class="cell c-cr">Cache read</span></li>`;
    return `
      <details class="card block"${open ? ' open' : ''}>
        <summary><h3>${esc(title)}</h3><span class="summary-meta">${rows.length}</span></summary>
        <ul class="list ${cost ? 'with-cost' : 'tokens-only'}">${head}${items}</ul>
      </details>`;
}

function providerSection(p: ProviderView, now: number): string {
    const s = p.summary;
    const id = `p-${p.id}`;
    const sessionPct = s.session ? percent(s.session.totals.value, p.sessionBudget.value) : undefined;

    let chip = '';
    if (p.activeLimit?.resetAt && p.activeLimit.resetAt > now) {
        chip = `<span class="chip crit">Limit reached</span>`;
    } else if (sessionPct !== undefined) {
        chip = `<span class="chip ${level(sessionPct) || 'ok'}">${sessionPct}% of 5h window</span>`;
    }

    const banner = p.activeLimit?.resetAt && p.activeLimit.resetAt > now
        ? `<div class="banner" role="status"><b>Limit reached at ${esc(fmtTime(p.activeLimit.ts))}.</b> Resets at ${esc(fmtTime(p.activeLimit.resetAt))}, in ${esc(fmtDuration(p.activeLimit.resetAt - now))}.</div>`
        : '';

    const sessionMeter = s.session
        ? meter({
            title: '5-hour window', value: s.session.totals.value, metric: p.metric, budget: p.sessionBudget, exact: p.sessionExact,
            resetText: `${fmtTime(s.session.start)} to ${fmtTime(s.session.end)}. Resets in ${fmtDuration(s.session.end - now)}.`,
        })
        : meter({
            title: '5-hour window', value: 0, metric: p.metric, budget: p.sessionBudget,
            resetText: 'Starts with your next request.', empty: 'Not started',
        });
    const weekMeter = p.weekBudget
        ? meter({
            title: 'This week', value: s.week.totals.value, metric: p.metric, budget: p.weekBudget, exact: p.weekExact,
            resetText: `Resets ${p.weekResetLabel ?? fmtDayTime(s.week.end)}, in ${fmtDuration(s.week.end - now)}.`,
        })
        : '';

    const stats = `
      <div class="stats">
        ${stat('Today', fmtValue(s.today.value, p.metric))}
        ${stat('Requests today', String(s.today.requests))}
        ${stat('All tokens today', fmtTokens(totalTokens(s.today)))}
        ${stat('Last activity', s.lastActivity ? fmtDayTime(s.lastActivity) : 'None')}
      </div>`;

    const models = breakdown('By model this week', 'Model', s.byModel.map(m => ({ name: m.model, totals: m.totals, note: m.approximate ? 'approx. price' : undefined })), p.metric, true);
    const projects = p.metric === 'cost'
        ? breakdown('By project this week', 'Project', s.byProject.slice(0, 10).map(r => ({ name: r.project, totals: r.totals })), p.metric, false)
        : '';

    return `
    <section class="provider" aria-labelledby="${id}">
      <header class="provider-head">
        <h2 id="${id}">${esc(p.title)}</h2>${chip}
      </header>
      ${banner}
      <div class="meters">${sessionMeter}${weekMeter}</div>
      ${stats}
      ${chart(p)}
      ${models}
      ${projects}
    </section>`;
}

export function renderUsageHtml(view: UsageView, opts: PanelOptions): string {
    const csp = `default-src 'none'; style-src ${opts.cspSource} 'nonce-${opts.nonce}'; script-src 'nonce-${opts.nonce}';`;
    const now = view.generatedAt;
    const sections = view.providers.map(p => providerSection(p, now)).join('');

    const ide = view.antigravityIde && view.antigravityIde.last7Days > 0
        ? `<section class="provider">
            <header class="provider-head"><h2>Antigravity IDE</h2></header>
            <div class="stats">${stat('Responses today', String(view.antigravityIde.today))}${stat('Last 7 days', String(view.antigravityIde.last7Days))}</div>
            <p class="note">The Antigravity IDE does not save token counts, so its requests are counted but not included in the token totals.</p>
          </section>`
        : '';

    const empty = view.providers.length === 0
        ? `<section class="card empty">
            <h2>No AI usage yet</h2>
            <p class="line muted">Context Cleaner reads Claude Code logs in ${opts.claudeRoots.map(r => `<code>${esc(r)}</code>`).join(' or ')}
            and Antigravity data in <code>~/.gemini</code>. ${opts.hasClaudeLogs ? 'There were no requests in the last 35 days.' : ''}</p>
            <p class="note">If Claude Code keeps its data somewhere else, set <code>contextcleaner.aiUsage.claudeConfigDir</code>.</p>
          </section>`
        : '';

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>AI Usage</title>
<style nonce="${opts.nonce}">
  :root {
    color-scheme: light dark;
    --gap: 12px;
    --radius: 10px;
    --fg: var(--vscode-foreground);
    --muted: var(--vscode-descriptionForeground);
    --bg: var(--vscode-editor-background);
    --card: var(--vscode-editorWidget-background, var(--vscode-sideBar-background));
    --line: var(--vscode-widget-border, var(--vscode-panel-border, rgba(128,128,128,0.25)));
    --track: color-mix(in srgb, var(--vscode-foreground) 12%, transparent);
    --accent: var(--vscode-charts-blue, var(--vscode-progressBar-background));
    --ok: var(--vscode-charts-green, #3fb950);
    --warn: var(--vscode-charts-yellow, var(--vscode-editorWarning-foreground));
    --crit: var(--vscode-charts-red, var(--vscode-errorForeground));
  }
  * { box-sizing: border-box; }
  body { container-type: inline-size; margin: 0; padding: 0; color: var(--fg); background: var(--bg); font-family: var(--vscode-font-family); font-size: var(--vscode-font-size, 13px); line-height: 1.45; }
  h1, h2, h3, p, ul, ol { margin: 0; padding: 0; }
  ul, ol { list-style: none; }
  .wrap { max-width: 980px; margin: 0 auto; padding: 14px 12px 24px; display: grid; gap: 18px; }

  /* Top bar */
  .top { display: grid; gap: 10px; }
  h1 { font-size: 1.35em; font-weight: 650; letter-spacing: -0.01em; }
  .sub { color: var(--muted); font-size: 0.92em; }
  .actions { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 6px; }
  button { font: inherit; min-height: 32px; padding: 6px 10px; border: 1px solid transparent; border-radius: 6px; cursor: pointer;
    color: var(--vscode-button-secondaryForeground); background: var(--vscode-button-secondaryBackground); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  button.primary { color: var(--vscode-button-foreground); background: var(--vscode-button-background); }
  button:hover { filter: brightness(1.12); }
  button:focus-visible, summary:focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: 2px; }

  /* Provider sections */
  .provider { display: grid; gap: var(--gap); }
  .provider + .provider { padding-top: 18px; border-top: 1px solid var(--line); }
  .provider-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
  h2 { font-size: 1.08em; font-weight: 650; }
  h3 { font-size: 0.95em; font-weight: 600; }
  .chip { font-size: 0.82em; font-weight: 600; padding: 2px 9px; border-radius: 999px; border: 1px solid currentColor; white-space: nowrap; }
  .chip.ok { color: var(--ok); } .chip.warn { color: var(--warn); } .chip.crit { color: var(--crit); }
  .banner { border-radius: 8px; padding: 10px 12px; border: 1px solid color-mix(in srgb, var(--crit) 55%, transparent); background: color-mix(in srgb, var(--crit) 12%, transparent); }

  /* Cards and meters */
  .card { background: var(--card); border: 1px solid var(--line); border-radius: var(--radius); padding: 12px 14px; min-width: 0; }
  .meters { display: grid; gap: var(--gap); }
  .meter { display: grid; gap: 6px; }
  .meter-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .big { font-size: 2.3em; font-weight: 700; line-height: 1.05; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
  .big .unit { font-size: 0.55em; font-weight: 600; margin-left: 2px; color: var(--muted); }
  .big.warn { color: var(--warn); } .big.crit { color: var(--crit); }
  .big.muted { font-size: 1.4em; font-weight: 600; color: var(--muted); }
  .bar { height: 8px; border-radius: 999px; background: var(--track); overflow: hidden; }
  .fill { display: block; height: 100%; border-radius: 999px; background: var(--accent); }
  .fill.warn { background: var(--warn); } .fill.crit { background: var(--crit); }
  .line { font-size: 0.95em; }
  .line b { font-weight: 650; }
  .muted { color: var(--muted); }
  .note { font-size: 0.88em; color: var(--muted); }
  .source { font-size: 0.85em; color: var(--accent); }
  .source.weak { color: var(--muted); }
  .tag { font-size: 0.75em; font-weight: 600; padding: 1px 7px; border-radius: 999px; color: var(--muted); border: 1px solid var(--line); white-space: nowrap; }
  .tag.ok { color: var(--ok); border-color: color-mix(in srgb, var(--ok) 50%, transparent); }

  /* Quick stats: two per row on narrow screens */
  .stats { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .stat { background: var(--card); border: 1px solid var(--line); border-radius: var(--radius); padding: 9px 12px; display: grid; gap: 2px; min-width: 0; }
  .stat-label { font-size: 0.8em; color: var(--muted); }
  .stat-value { font-size: 1.05em; font-weight: 650; font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  /* Collapsible blocks */
  .block { padding: 0; }
  .block > summary { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 11px 14px; cursor: pointer; list-style: none; min-height: 40px; }
  .block > summary::-webkit-details-marker { display: none; }
  .block > summary::after { content: ""; width: 7px; height: 7px; border-right: 2px solid var(--muted); border-bottom: 2px solid var(--muted); transform: rotate(45deg); margin: -3px 2px 0 0; flex: none; }
  .block[open] > summary::after { transform: rotate(-135deg); margin-top: 3px; }
  .block > summary h3 { flex: 1; }
  .summary-meta { font-size: 0.85em; color: var(--muted); }
  .block > :not(summary) { margin: 0 14px; }
  .block > :last-child { margin-bottom: 14px; }

  /* 14-day chart */
  .block .chart { display: grid; grid-template-columns: repeat(14, 1fr); gap: 3px; align-items: end; height: 110px; margin-top: 10px; }
  .day { display: grid; grid-template-rows: 1fr auto; height: 100%; min-width: 0; }
  .col { display: flex; align-items: flex-end; height: 100%; }
  .colbar { display: block; width: 100%; border-radius: 3px 3px 1px 1px; background: color-mix(in srgb, var(--accent) 70%, transparent); }
  .day.today .colbar { background: var(--accent); }
  .daylabel { font-size: 0.72em; color: var(--muted); text-align: center; margin-top: 4px; font-variant-numeric: tabular-nums; }
  .day:nth-child(even):not(.today) .daylabel { visibility: hidden; }

  /* Breakdowns: stacked rows on narrow screens */
  .list { display: grid; gap: 2px; margin-top: 2px; }
  .item { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 10px; row-gap: 4px; padding: 9px 0; border-top: 1px solid var(--line); }
  .item:first-of-type, .item.head + .item { border-top: 0; }
  .item.head { display: none; }
  .name { font-weight: 600; overflow-wrap: anywhere; }
  .val { font-weight: 650; font-variant-numeric: tabular-nums; text-align: right; }
  .share { grid-column: 1 / -1; height: 4px; border-radius: 999px; background: var(--track); overflow: hidden; }
  .share > span { display: block; height: 100%; background: var(--accent); border-radius: 999px; }
  .compact { grid-column: 1 / -1; font-size: 0.86em; }
  .cell { display: none; }
  code { font-family: var(--vscode-editor-font-family); font-size: 0.92em; overflow-wrap: anywhere; }
  footer { font-size: 0.86em; color: var(--muted); display: grid; gap: 6px; }
  .empty { display: grid; gap: 8px; }

  /* Wider panels: header in one row, meters side by side, four stats */
  @container (min-width: 520px) {
    .wrap { padding: 20px 20px 32px; gap: 22px; }
    .top { grid-template-columns: 1fr auto; align-items: end; }
    .actions { grid-template-columns: repeat(3, auto); }
    .meters { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
    .stats { grid-template-columns: repeat(4, 1fr); }
    .block .chart { height: 140px; gap: 6px; }
    .day:nth-child(even):not(.today) .daylabel { visibility: visible; }
  }

  /* Wide panels: breakdowns become tables */
  @container (min-width: 760px) {
    .list.with-cost .item { grid-template-columns: minmax(0, 2.2fr) repeat(5, minmax(0, 1fr)) minmax(0, 1fr); }
    .list.tokens-only .item { grid-template-columns: minmax(0, 2.2fr) repeat(4, minmax(0, 1fr)) minmax(0, 1fr); }
    .item { align-items: center; padding: 7px 0; }
    .item.head { display: grid; font-size: 0.82em; color: var(--muted); font-weight: 600; }
    .item.head .name, .item.head .val { font-weight: 600; }
    .share, .compact { display: none; }
    .cell { display: block; text-align: right; font-variant-numeric: tabular-nums; }
    .name { grid-column: 1; grid-row: 1; }
    .c-req { grid-column: 2; grid-row: 1; } .c-in { grid-column: 3; grid-row: 1; } .c-out { grid-column: 4; grid-row: 1; }
    .list.with-cost .c-cw { grid-column: 5; grid-row: 1; } .list.with-cost .c-cr { grid-column: 6; grid-row: 1; } .list.with-cost .val { grid-column: 7; grid-row: 1; }
    .list.tokens-only .c-cr { grid-column: 5; grid-row: 1; } .list.tokens-only .val { grid-column: 6; grid-row: 1; }
  }
</style>
</head>
<body>
<main class="wrap">
  <header class="top">
    <div>
      <h1>AI Usage</h1>
      <p class="sub">${esc(opts.planLabel)}. Updated ${esc(fmtTime(now))}.</p>
    </div>
    <nav class="actions" aria-label="Actions">
      <button class="primary" data-cmd="refresh">Refresh</button>
      <button data-cmd="calibrate" title="Use this when Claude tells you that you hit a limit">Hit a limit?</button>
      <button data-cmd="settings">Settings</button>
    </nav>
  </header>
  ${empty}${sections}${ide}
  <footer>
    <p>Read from files on this computer. Nothing is sent anywhere. Token counts are exactly what each tool logged.</p>
    <p>Claude Code costs use API list prices as of ${esc(opts.pricesAsOf)}. Subscriptions are not billed per token, so percentages compare API-equivalent usage with your quota. Quotas are learned each time a tool reports that a limit was reached.</p>
  </footer>
</main>
<script nonce="${opts.nonce}">
  const vscode = acquireVsCodeApi();
  document.querySelectorAll('button[data-cmd]').forEach(b => b.addEventListener('click', () => vscode.postMessage({ command: b.dataset.cmd })));
</script>
</body>
</html>`;
}
