// Claude API list prices in USD per million tokens, used to turn local token
// counts into an API-equivalent cost. Source: platform.claude.com pricing page.
// Cache writes are priced from the input price: 1.25x for 5 minutes, 2x for 1 hour.

export const PRICES_AS_OF = '2026-11-30';

export interface ModelPrice {
    input: number;
    output: number;
    cacheRead: number;
    /** Higher prices that apply when a request's prompt exceeds `threshold` tokens. */
    longContext?: { threshold: number; input: number; output: number; cacheRead: number };
}

const P = (input: number, output: number, cacheRead: number): ModelPrice => ({ input, output, cacheRead });

/** Keyed by normalized model id (no date suffix, no context-size tag). */
const PRICE_TABLE: Record<string, ModelPrice> = {
    'claude-fable-5-2': P(8, 40, 0.20),
    'claude-mythos-5-2': P(8, 40, 0.20),
    'claude-fable-5-1': P(10, 50, 0.25),
    'claude-mythos-5-1': P(10, 50, 0.25),
    'claude-fable-5': P(10, 50, 1),
    'claude-mythos-5': P(10, 50, 1),
    'claude-opus-5-5': P(4, 20, 0.20),
    'claude-opus-5': P(5, 25, 0.50),
    'claude-opus-4-8': P(5, 25, 0.50),
    'claude-opus-4-7': P(5, 25, 0.50),
    'claude-opus-4-6': P(5, 25, 0.50),
    'claude-opus-4-5': P(5, 25, 0.50),
    'claude-opus-4-1': P(15, 75, 1.50),
    'claude-opus-4': P(15, 75, 1.50),
    'claude-sonnet-5-5': P(2, 10, 0.10),
    'claude-sonnet-5': P(2, 10, 0.20),
    'claude-sonnet-4-6': P(3, 15, 0.30),
    'claude-sonnet-4-5': P(3, 15, 0.30),
    'claude-sonnet-4': P(3, 15, 0.30),
    'claude-3-7-sonnet': P(3, 15, 0.30),
    'claude-haiku-5-5': { input: 0.10, output: 0.50, cacheRead: 0.01, longContext: { threshold: 100_000, input: 0.50, output: 2.50, cacheRead: 0.05 } },
    'claude-haiku-4-5': P(1, 5, 0.10),
    'claude-3-5-haiku': P(0.80, 4, 0.08),
    'claude-3-haiku': P(0.25, 1.25, 0.03),
};

/** Used for model ids not in the table, matched by family name. */
const FAMILY_FALLBACK: [string, string][] = [
    ['mythos', 'claude-mythos-5-2'],
    ['fable', 'claude-fable-5-2'],
    ['opus', 'claude-opus-5-5'],
    ['sonnet', 'claude-sonnet-5-5'],
    ['haiku', 'claude-haiku-5-5'],
];

export function normalizeModelId(model: string): string {
    return model
        .toLowerCase()
        .replace(/\[.*?\]/g, '')          // context tags like [1m]
        .replace(/^.*?(claude-)/, '$1')   // provider prefixes like anthropic. or us.anthropic.
        .replace(/@.*$/, '')              // Vertex version separator
        .replace(/-v\d+(:\d+)?$/, '')     // Bedrock version suffix
        .replace(/-\d{8}$/, '')           // date snapshot suffix
        .trim();
}

export interface PriceLookup {
    price: ModelPrice;
    /** True when the model was not in the table and a family price was used. */
    approximate: boolean;
}

export function priceFor(model: string): PriceLookup | undefined {
    const id = normalizeModelId(model);
    const exact = PRICE_TABLE[id];
    if (exact) { return { price: exact, approximate: false }; }
    for (const [family, fallback] of FAMILY_FALLBACK) {
        if (id.includes(family)) { return { price: PRICE_TABLE[fallback], approximate: true }; }
    }
    return undefined;
}

export interface TokenCounts {
    input: number;
    output: number;
    cacheWrite5m: number;
    cacheWrite1h: number;
    cacheRead: number;
}

/** API-equivalent cost of one request in USD. Unknown models cost 0. */
export function costOf(model: string, t: TokenCounts): number {
    const lookup = priceFor(model);
    if (!lookup) { return 0; }
    let { input, output, cacheRead } = lookup.price;
    const lc = lookup.price.longContext;
    if (lc && t.input + t.cacheRead + t.cacheWrite5m + t.cacheWrite1h > lc.threshold) {
        ({ input, output, cacheRead } = lc);
    }
    return (
        t.input * input +
        t.output * output +
        t.cacheWrite5m * input * 1.25 +
        t.cacheWrite1h * input * 2 +
        t.cacheRead * cacheRead
    ) / 1_000_000;
}
