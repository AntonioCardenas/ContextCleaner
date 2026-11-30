// Last line of defense before anything is deleted. Every path is checked
// against an allowlist of base folders and a list of protected names, right
// before removal, no matter which feature asked for it.
import * as path from 'path';
import { HostEnv } from './env';

/**
 * Folder or file names that are never removed when they appear anywhere below
 * an allowed base. They hold settings, credentials, extensions, chat history
 * or agent memory.
 */
export const PROTECTED_SEGMENTS: readonly string[] = [
    'user',
    'extensions',
    'globalstorage',
    'workspacestorage',
    'history',
    'backups',
    'profiles',
    'snippets',
    'programs',
    'brain',
    'conversations',
    'worktrees',
    'knowledge',
    'annotations',
    'plugin_data',
    'antigravity-browser-profile',
    'user_settings',
    'user_settings.json',
    'mcp',
    'mcp.json',
    'mcp_config.json',
    'settings.json',
    'argv.json',
    'oauth_creds.json',
    'google_accounts.json',
    'token',
    'hosts.json',
    'apps.json',
    '.claude.json',
    'installation_id',
    'localhistory',
];

export class UnsafePathError extends Error {
    constructor(public readonly target: string, reason: string) {
        super(`Refused to delete ${target}: ${reason}`);
        this.name = 'UnsafePathError';
    }
}

export interface GuardOptions {
    /** Folders under which removal is allowed. */
    allowedBases: string[];
    /** Protected names that a specific operation may cross (for example "user" and "workspacestorage" for Clear Context). */
    allowSegments?: string[];
}

export class SafetyGuard {
    private readonly bases: string[];
    private readonly protectedSet: Set<string>;
    private readonly caseInsensitive: boolean;

    constructor(private readonly env: HostEnv, options: GuardOptions) {
        this.caseInsensitive = env.platform !== 'linux';
        const allow = new Set((options.allowSegments ?? []).map(s => s.toLowerCase()));
        this.protectedSet = new Set(PROTECTED_SEGMENTS.filter(s => !allow.has(s)));
        // Drop any base that is a root, the home folder or one of its ancestors.
        this.bases = options.allowedBases
            .map(b => path.resolve(b))
            .filter(b => !this.isRoot(b) && !this.isHomeOrAncestor(b));
    }

    /** Throws unless `p` may be removed (it must sit strictly inside an allowed base). */
    assertRemovable(p: string): void {
        this.check(p, false);
    }

    /** Throws unless `p` may be listed for removal of its children (inside or equal to an allowed base). */
    assertContainer(p: string): void {
        this.check(p, true);
    }

    isRemovable(p: string): boolean {
        try {
            this.assertRemovable(p);
            return true;
        } catch {
            return false;
        }
    }

    private check(p: string, allowEqual: boolean): void {
        if (!path.isAbsolute(p)) {
            throw new UnsafePathError(p, 'path is not absolute');
        }
        const resolved = path.resolve(p);
        if (this.isRoot(resolved)) {
            throw new UnsafePathError(p, 'filesystem root');
        }
        if (this.isHomeOrAncestor(resolved)) {
            throw new UnsafePathError(p, 'home folder or one of its parents');
        }
        for (const base of this.bases) {
            const rel = this.relative(base, resolved);
            if (rel === undefined) { continue; }
            if (rel === '' && !allowEqual) { continue; }
            const segments = rel === '' ? [] : rel.split(path.sep);
            const hit = segments.find(s => this.protectedSet.has(s.toLowerCase()));
            if (hit) {
                throw new UnsafePathError(p, `"${hit}" is protected`);
            }
            return;
        }
        throw new UnsafePathError(p, 'outside the allowed cache folders');
    }

    /** Relative path from base to p, '' when equal, undefined when p is outside base. */
    private relative(base: string, p: string): string | undefined {
        const a = this.caseInsensitive ? base.toLowerCase() : base;
        const b = this.caseInsensitive ? p.toLowerCase() : p;
        if (a === b) { return ''; }
        const rel = path.relative(a, b);
        if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) { return undefined; }
        // Return the original-case relative path for messages.
        return path.relative(base, p);
    }

    private isRoot(p: string): boolean {
        return path.parse(p).root === p;
    }

    private isHomeOrAncestor(p: string): boolean {
        const home = path.resolve(this.env.home);
        const a = this.caseInsensitive ? p.toLowerCase() : p;
        const h = this.caseInsensitive ? home.toLowerCase() : home;
        if (a === h) { return true; }
        const rel = path.relative(a, h);
        return !!rel && !rel.startsWith('..') && !path.isAbsolute(rel);
    }
}
