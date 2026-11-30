// Host environment description. Kept free of the `vscode` module so the
// cleaning, MCP and AI usage logic can be unit tested in plain Node with a
// fake home directory.
import * as os from 'os';
import * as path from 'path';

export type PlatformName = 'win32' | 'darwin' | 'linux';

export interface HostEnv {
    platform: PlatformName;
    home: string;
    /** Per-user temp directory (os.tmpdir()). */
    tmpdir: string;
    /** Where VS Code-family editors keep their user data folder ("Code", "Cursor", ...). */
    userDataRoot: string;
    /** Per-user cache root: ~/Library/Caches, $XDG_CACHE_HOME or ~/.cache, %LOCALAPPDATA%. */
    cacheHome: string;
    /** Windows %APPDATA% (roaming). Same as userDataRoot elsewhere. */
    appData: string;
    /** Windows %LOCALAPPDATA%. Same as cacheHome elsewhere. */
    localAppData: string;
    /** Current user id on POSIX systems, used to only touch files we own. */
    uid?: number;
    vars: Record<string, string | undefined>;
}

export function hostEnv(): HostEnv {
    return buildEnv({
        platform: process.platform as PlatformName,
        home: os.homedir(),
        tmpdir: os.tmpdir(),
        vars: process.env,
        uid: typeof process.getuid === 'function' ? process.getuid() : undefined,
    });
}

/** Builds a HostEnv from a few inputs. Tests use this with a fake home. */
export function buildEnv(input: {
    platform: PlatformName;
    home: string;
    tmpdir?: string;
    vars?: Record<string, string | undefined>;
    uid?: number;
}): HostEnv {
    const { platform, home } = input;
    const vars = input.vars ?? {};
    const tmpdir = input.tmpdir ?? path.join(home, 'tmp');

    if (platform === 'win32') {
        const appData = vars.APPDATA || path.join(home, 'AppData', 'Roaming');
        const localAppData = vars.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
        return { platform, home, tmpdir, userDataRoot: appData, cacheHome: localAppData, appData, localAppData, uid: input.uid, vars };
    }
    if (platform === 'darwin') {
        const support = path.join(home, 'Library', 'Application Support');
        const caches = path.join(home, 'Library', 'Caches');
        return { platform, home, tmpdir, userDataRoot: support, cacheHome: caches, appData: support, localAppData: caches, uid: input.uid, vars };
    }
    const config = vars.XDG_CONFIG_HOME || path.join(home, '.config');
    const cache = vars.XDG_CACHE_HOME || path.join(home, '.cache');
    return { platform: 'linux', home, tmpdir, userDataRoot: config, cacheHome: cache, appData: config, localAppData: cache, uid: input.uid, vars };
}

export function formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) { return '0 B'; }
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let value = bytes;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
        value /= 1024;
        unit++;
    }
    const digits = value >= 100 || unit === 0 ? 0 : 1;
    return `${value.toFixed(digits)} ${units[unit]}`;
}
