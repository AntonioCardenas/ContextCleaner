# Change Log

All notable changes to the "contextcleaner" extension will be documented in this file.

Check [Keep a Changelog](http://keepachangelog.com/) for recommendations on how to structure this file.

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