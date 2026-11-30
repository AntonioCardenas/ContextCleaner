# Changelog

All notable changes to Context Cleaner are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [1.3.0] - 2026-11-30

### Added
- **AI usage meter for Claude Code and Antigravity.** Exact token counts from local logs, API-equivalent cost for Claude Code, the current 5-hour window and week, and breakdowns by day, model and project. A status bar meter turns yellow at 80% and red at 95%.
- **Quotas learned from real limit events.** When Claude Code or Antigravity reports that a limit was reached, the usage at that moment becomes your quota and the reset time the tool reported anchors the window. A command sets your own budget if you prefer.
- **Antigravity usage**: Gemini models and third-party models tracked separately, plus Antigravity IDE request counts.
- **MCP Inspector for every tool**: VS Code (user and workspace), Cursor, Windsurf, Antigravity, Claude Code, Claude Desktop, Gemini CLI, Cline and Roo Code. Remote (URL) servers are supported. Jump to a server's definition or copy its launch command.
- **Scan-first cleaning**: every clean shows real sizes per item, lets you choose, asks once, then reports the space freed.
- Getting Started walkthrough, a running "space freed" total in the main menu, and a rating request that appears rarely and can be turned off.

### Changed
- The cleaner now uses an explicit allowlist of caches each tool recreates, and every path is re-checked against a protected list right before deletion.
- Clean Current IDE and Deep Clean target the real editor caches (Cache, Code Cache, GPUCache, CachedData, CachedExtensionVSIXs, logs, crash reports) for VS Code, Insiders, VSCodium, Cursor, Windsurf and Antigravity.
- Model downloads, JetBrains indexes and temp files are opt-in and start unchecked.
- MCP toggles preserve comments and formatting in JSONC config files.
- Display name, description and keywords updated so the extension is easier to find.

### Fixed
- **Data loss:** Deep Clean no longer empties `~/.gemini` (Antigravity conversations, brain, worktrees, MCP config, browser profile, Gemini CLI credentials), and Clean Current IDE no longer empties `~/.cursor` (including `mcp.json`) or `~/.copilot`.
- Deep Clean no longer empties all of `/tmp` or Windows Prefetch.
- Reported sizes are now recursive and accurate.
- MCP Inspector no longer fails on VS Code's `servers` format, JSONC comments or remote servers.
- Session Manager restores JetBrains backups, confirms with a modal before overwriting, and no longer copies its metadata file into restored profiles.
- Browser recordings: supports the newer Antigravity location, uses local dates, and the scheduled cleanup no longer opens the output panel on startup.
- The package no longer ships stale compiled files from removed features.

## [1.2.3] - 2026-01-27

### Added
- Global shortcut Cmd+Alt+C (macOS) / Ctrl+Alt+C (Windows, Linux) for the main menu.

### Changed
- Removed the sidebar panel. The extension is used through the keyboard shortcut or the status bar.

### Removed
- Unused icons and resources, reducing package size.

## [1.2.2] - 2026-01-26

### Added
- View mode toggle between compact (status bar) and sidebar modes.

### Fixed
- The extension was not visible in the sidebar or status bar on first load.

## [1.2.1] - 2026-01-26

### Added
- Browser Recordings manager for Antigravity, with daily or weekly scheduled cleanup.
- Status bar shortcuts with `contextcleaner.statusBar.*` settings.

## [1.1.17] - 2026-01-26

### Added
- Clean Current IDE (targeted cleaning) and Deep Clean (all IDEs).
- Refresh button for MCP configurations.

### Changed
- Renamed the extension to "Context Cleaner".
- Lowered the engine requirement to VS Code 1.90 for Cursor compatibility.

## [0.1.15] - 2026-01-26

### Added
- Cleaning for GitHub Copilot, HuggingFace, PyTorch, Cursor and Antigravity caches.

## [0.1.14] - 2026-01-25

### Changed
- Removed outdated references to network reset and browser locking from the README.

## [0.1.12] - 2026-01-25

### Added
- Enable and disable MCP servers from the MCP Inspector.

### Fixed
- Extension icon in the Marketplace.

## [0.1.0] - 2026-01-25

- Initial release.

[1.3.0]: https://github.com/AntonioCardenas/ContextCleaner/compare/4b97fa8...v1.3.0
