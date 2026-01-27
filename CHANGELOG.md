# Change Log

All notable changes to the "contextcleaner" extension will be documented in this file.

Check [Keep a Changelog](http://keepachangelog.com/) for recommendations on how to structure this file.

## [1.2.3]
- **New**: **Global Shortcut**. Added `Cmd+Opt+C` (Mac) / `Ctrl+Alt+C` (Windows) to instantly trigger the ContextCleaner Main Menu.
- **Changed**: **Streamlined UI**. Removed the Sidebar Control Panel. The extension is now designed to be used via Keybinding or Status Bar for a faster, unobtrusive workflow.
- **Cleanup**: Removed unused Phosphor icons and resources, reducing the extension package size.

## [1.2.2]
- **New**: **View Mode Toggle**. Added a toggle button (`$(layout)`) in both the Sidebar header and Status Bar to easily switch between "Compact Mode" (Status Bar only) and "Sidebar Mode" (Activity Bar).
- **Fix**: Resolved an issue where the extension would not be visible in the sidebar or status bar on first load (added `onStartupFinished` activation).
- **Cleanup**: Removed redundant activation events in `package.json` to reduce warnings.
- **Keywords**: Improved marketplace discoverability with new keywords.

## [1.2.1]
- **New**: **Browser Recordings Manager**. Manage and auto-clean browser recordings from Antigravity. includes scheduling (Daily/Weekly) for automatic cleanup.
- **New**: **Status Bar Shortcuts**. Added customizable status bar items for quick access to "Clean Current", "Deep Clean", "Recordings", etc.
- **Config**: Added configuration settings (`contextcleaner.statusBar.*`) to toggle visibility of status bar items.
- **UI**: Added "Browser Recordings" section to the sidebar.

## [1.1.17]

- **New**: **Targeted Cleaning** ("Clean Current IDE"). The system now detects whether you are running in VS Code, Cursor, or Antigravity and cleans *only* the junk relevant to your active environment.
- **New**: **Deep Clean** ("Clean All"). A dedicated option to wipe all traces from all installed IDEs at once.
- **UI**: Sidebar now features distinct buttons for "Clean Current IDE" (Home icon) and "Deep Clean" (Stack icon).
- **Safety**: "Clean Current IDE" skips general OS temp files to minimize impact on other running applications.
- **Fix**: Resolved compatibility issues with Cursor and older VS Code versions (downgraded engine requirement to 1.90.0).
- **Improved**: System Cleaner now explicitly protects sensitive Antigravity configuration files (`knowledge`, `mcp_config.json`, `user_settings`) from deletion.
- **New**: Added a "Refresh Configs" button to the sidebar to instantly re-scan MCP configurations.
- **Meta**: Renamed extension to "Context Cleaner" (with space) for better discoverability.

## [0.1.15]

- **Enhanced**: System Cleaner now targets specific AI and development junk folders instead of generic cleanups.
- **New**: Added safe cleaning support for:
    - GitHub Copilot (`~/.copilot`, `~/.cache/github-copilot`)
    - AI Model Caches (`~/.cache/huggingface`, `~/.cache/torch`)
    - Cursor & Antigravity Configs (`~/.cursor`, `~/.antigravity`, `~/.gemini`)
## [0.1.12]

- **New**: MCP Inspector now allows **enabling and disabling** MCP servers directly from the list.
- **New**: Multi-select interface for managing active MCPs with visual status indicators.
- **New**: Automatic config file updates for VS Code, Claude, and basic JSON MCP configs.
- **Fixed**: Extension icon now correctly displays in the VS Code Marketplace and Extensions list (added PNG format).

## [Unreleased]

## [0.1.14]

- **Documentation**: Removed outdated references to "Network Reset" and "Browser Locking" from README.

- Initial release