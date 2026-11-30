// Small, respectful retention features: a running "space freed" total, a
// rating request that appears rarely and can be turned off, and a one-time
// note after updates.
import * as vscode from 'vscode';
import { formatBytes } from './core/env';

const KEY_FREED = 'contextcleaner.totalFreedBytes';
const KEY_CLEANS = 'contextcleaner.meaningfulCleans';
const KEY_LAST_PROMPT = 'contextcleaner.lastRatingPrompt';
const KEY_NEVER = 'contextcleaner.ratingPromptNever';
const KEY_VERSION = 'contextcleaner.lastSeenVersion';

const EXTENSION_ID = 'yeoudev.contextcleaner';
const MARKETPLACE_REVIEW = `https://marketplace.visualstudio.com/items?itemName=${EXTENSION_ID}&ssr=false#review-details`;
const OPEN_VSX_PAGE = 'https://open-vsx.org/extension/yeoudev/contextcleaner/reviews';
const GITHUB_REPO = 'https://github.com/AntonioCardenas/ContextCleaner';

const MEANINGFUL_BYTES = 100 * 1024 * 1024;
const CLEANS_BEFORE_PROMPT = 3;
const PROMPT_INTERVAL_MS = 30 * 86_400_000;

export function totalFreed(context: vscode.ExtensionContext): number {
    return context.globalState.get<number>(KEY_FREED, 0);
}

export function freedSummary(context: vscode.ExtensionContext): string | undefined {
    const total = totalFreed(context);
    return total > 0 ? `Freed so far: ${formatBytes(total)}` : undefined;
}

/** The review page for the store this editor installs from. */
export function reviewUrl(): string {
    return vscode.env.uriScheme === 'vscode' || vscode.env.uriScheme === 'vscode-insiders' ? MARKETPLACE_REVIEW : OPEN_VSX_PAGE;
}

export async function recordClean(context: vscode.ExtensionContext, freedBytes: number): Promise<void> {
    await context.globalState.update(KEY_FREED, totalFreed(context) + Math.max(0, freedBytes));
    if (freedBytes >= MEANINGFUL_BYTES) {
        await context.globalState.update(KEY_CLEANS, context.globalState.get<number>(KEY_CLEANS, 0) + 1);
    }
    await maybeAskForRating(context);
}

async function maybeAskForRating(context: vscode.ExtensionContext): Promise<void> {
    if (!vscode.workspace.getConfiguration('contextcleaner.ratingPrompt').get<boolean>('enabled', true)) { return; }
    if (context.globalState.get<boolean>(KEY_NEVER, false)) { return; }
    if (context.globalState.get<number>(KEY_CLEANS, 0) < CLEANS_BEFORE_PROMPT) { return; }
    const last = context.globalState.get<number>(KEY_LAST_PROMPT, 0);
    if (Date.now() - last < PROMPT_INTERVAL_MS) { return; }
    await context.globalState.update(KEY_LAST_PROMPT, Date.now());

    const choice = await vscode.window.showInformationMessage(
        `Context Cleaner has freed ${formatBytes(totalFreed(context))} for you. If it helps, a rating helps other developers find it.`,
        'Rate it', 'Star on GitHub', 'Later', 'Don\'t ask again',
    );
    if (choice === 'Rate it') {
        await vscode.env.openExternal(vscode.Uri.parse(reviewUrl()));
        await context.globalState.update(KEY_NEVER, true);
    } else if (choice === 'Star on GitHub') {
        await vscode.env.openExternal(vscode.Uri.parse(GITHUB_REPO));
        await context.globalState.update(KEY_NEVER, true);
    } else if (choice === 'Don\'t ask again') {
        await context.globalState.update(KEY_NEVER, true);
    }
}

/** Shows a short note once after the extension is updated to a new minor version. */
export async function showWhatsNew(context: vscode.ExtensionContext): Promise<void> {
    const version = String(context.extension.packageJSON.version ?? '');
    const previous = context.globalState.get<string>(KEY_VERSION);
    await context.globalState.update(KEY_VERSION, version);
    if (!previous) { return; } // fresh install: the walkthrough covers it
    const minor = (v: string) => v.split('.').slice(0, 2).join('.');
    if (minor(previous) === minor(version)) { return; }

    const choice = await vscode.window.showInformationMessage(
        `Context Cleaner ${version}: safer scan-first cleaning, an MCP Inspector for every tool, and an AI usage meter for Claude Code and Antigravity.`,
        'Open AI Usage', 'What\'s new',
    );
    if (choice === 'Open AI Usage') {
        await vscode.commands.executeCommand('contextcleaner.aiUsage');
    } else if (choice === 'What\'s new') {
        await vscode.env.openExternal(vscode.Uri.parse(`${GITHUB_REPO}/blob/main/CHANGELOG.md`));
    }
}
