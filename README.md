# Context Cleaner

**Free disk space, reset AI context, see every MCP server, and track your Claude Code and Antigravity usage, without leaving VS Code, Cursor, Windsurf or Antigravity.**

[![Visual Studio Marketplace](https://img.shields.io/visual-studio-marketplace/v/yeoudev.contextcleaner?label=VS%20Marketplace)](https://marketplace.visualstudio.com/items?itemName=yeoudev.contextcleaner)
[![Marketplace installs](https://img.shields.io/visual-studio-marketplace/i/yeoudev.contextcleaner?label=installs)](https://marketplace.visualstudio.com/items?itemName=yeoudev.contextcleaner)
[![Open VSX](https://img.shields.io/open-vsx/v/yeoudev/contextcleaner?label=Open%20VSX)](https://open-vsx.org/extension/yeoudev/contextcleaner)
[![Open VSX downloads](https://img.shields.io/open-vsx/dt/yeoudev/contextcleaner?label=downloads)](https://open-vsx.org/extension/yeoudev/contextcleaner)
[![GitHub stars](https://img.shields.io/github/stars/AntonioCardenas/ContextCleaner?style=flat&label=stars)](https://github.com/AntonioCardenas/ContextCleaner)
[![License: MIT](https://img.shields.io/github/license/AntonioCardenas/ContextCleaner)](LICENSE.md)

![Context Cleaner](media/banner.png)

[Leer en español](README.es.md)

## Install

- **VS Code:** [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=yeoudev.contextcleaner)
- **Cursor, Windsurf, Antigravity, VSCodium:** [Open VSX](https://open-vsx.org/extension/yeoudev/contextcleaner)
- **Quick Open** (Ctrl+P / Cmd+P): `ext install yeoudev.contextcleaner`

Then press **Ctrl+Alt+C** (**Cmd+Alt+C** on macOS) or click **Cleaner** in the status bar.

## Why

Editors and AI coding tools quietly pile up gigabytes: browser engine caches, compiled code caches, downloaded extension packages, logs, crash dumps, model downloads and per-workspace state. That is often the real reason behind "VS Code is using too much disk space", "Cursor feels slow" or an AI assistant that keeps dragging in stale context.

Context Cleaner finds that clutter, shows you exactly how big it is, and removes only what you choose. Nothing that holds your settings, extensions, credentials, chat history or agent memory is ever touched.

## Features

### Scan-first cache cleaner

- **Clean Current IDE** measures the caches of the editor you are using: Cache, Code Cache, GPUCache, CachedData, downloaded extension packages, logs and crash reports.
- **Deep Clean** covers every VS Code-family editor installed (VS Code, Insiders, VSCodium, Cursor, Windsurf, Antigravity), the Antigravity agent, the GitHub Copilot cache, JetBrains caches, HuggingFace and PyTorch model downloads, and your own old temp files.
- You see real sizes first, check what goes, and confirm once. Then Context Cleaner tells you how much space it freed.
- Heavy or slow-to-rebuild items (model downloads, JetBrains indexes, temp files) start unchecked.

### AI usage meter for Claude Code and Antigravity

![AI Usage panel](media/ai-usage.png)

- **Exact token counts** read from the logs these tools already keep on your machine, de-duplicated the same way the tools write them.
- **Claude Code:** your current 5-hour window and week, API-equivalent cost, and breakdowns by day, model and project.
- **Antigravity:** token totals for Gemini models and for third-party models (Claude and others), plus Antigravity IDE request counts.
- **Real quotas, learned automatically.** When Claude Code or Antigravity reports that a limit was reached, Context Cleaner records how much you had used at that moment and the exact reset time the tool reported. From then on, percentages are measured against your real quota, not a guess.
- A compact meter in the status bar turns yellow at 80% and red at 95%.

### MCP Inspector

One list of every MCP server configured on your machine:

- VS Code (user and workspace `mcp.json`), Cursor, Windsurf, Antigravity
- Claude Code (`~/.claude.json` and project `.mcp.json`), Claude Desktop, Gemini CLI
- Cline and Roo Code

Turn servers on or off where the tool supports it. Comments and formatting in your config files are preserved exactly. For any server, jump to its definition or copy its launch command. Servers relevant to the current project (Angular, React, Python, Go and more) are marked.

### Clear workspace context

Reset the saved state of the current workspace, or of every workspace in every installed editor: extension data, AI chat sessions and agent memory. Useful when an assistant keeps resurfacing old context or an extension gets stuck in a bad state. Your code and global settings are not touched.

### Session Manager

Back up and restore browser profiles (Chrome, Edge, Brave, Opera), Antigravity app data and JetBrains IDE settings. "Light" backups keep logins and preferences in about 20 MB.

### Browser recordings

Delete the recordings Antigravity's browser agent saves, or schedule automatic daily or weekly cleanup.

## What gets deleted, and what never does

| Removed (only when you check it) | Never touched |
|---|---|
| Editor caches: Cache, Code Cache, GPUCache, CachedData, CachedExtensionVSIXs | Settings, keybindings, snippets, profiles (`User/`) |
| Editor logs and crash reports | Installed extensions |
| macOS cache folders for each editor | Workspace state (except through Clear Workspace Context) |
| Antigravity agent cache and logs | Antigravity conversations, brain, worktrees, knowledge |
| GitHub Copilot cache | MCP config files (`mcp.json`, `mcp_config.json`) |
| JetBrains caches and indexes (opt-in) | Credentials and tokens (`oauth_creds.json`, HuggingFace `token`) |
| HuggingFace and PyTorch model downloads (opt-in) | Browser profiles, including Antigravity's |
| Your temp files older than 2 days (opt-in) | JetBrains Local History |

Every path is checked again against this protected list immediately before it is removed.

## Supported editors and tools

| Editor or tool | Cache cleaning | Clear context | MCP configs read | Usage tracked |
|---|---|---|---|---|
| VS Code and VS Code Insiders | Yes | Yes | Yes | |
| Cursor | Yes | Yes | Yes | |
| Windsurf | Yes | Yes | Yes | |
| Antigravity | Yes | Yes | Yes | Yes |
| VSCodium | Yes | Yes | Yes | |
| JetBrains IDEs | Yes (Deep Clean) | | | |
| Claude Code | | | Yes | Yes |
| Claude Desktop, Gemini CLI, Cline, Roo Code | | | Yes | |

Every feature, including the AI usage meter, runs in any of these editors on Windows, macOS and Linux (VS Code 1.90 or newer). "Usage tracked" lists the tools whose AI usage the meter reads.

## Commands

Open the Command Palette and type **Context Cleaner**:

| Command | What it does |
|---|---|
| Main Menu (Ctrl+Alt+C / Cmd+Alt+C) | Every feature in one menu |
| Clean Current IDE | Scan and clean the editor you are using |
| Deep Clean (All IDEs and AI Tools) | Scan and clean everything supported |
| Show AI Usage | Open the AI usage panel |
| AI Usage: I Just Hit My Claude Limit | Set your Claude budget from current usage |
| MCP Inspector | List, toggle and open MCP servers |
| Clear Workspace Context | Reset workspace state for one or all workspaces |
| Session Manager (Backup and Restore) | Back up or restore profiles |
| Browser Recordings | Delete or schedule cleanup of Antigravity recordings |
| Get Started | Open the walkthrough |

## Settings

| Setting | Default | Description |
|---|---|---|
| `contextcleaner.aiUsage.plan` | `pro` | Claude plan used for a starting estimate until a real limit is seen |
| `contextcleaner.aiUsage.weeklyResetDay` | `auto` | Day your Claude weekly limit resets (`auto` learns it from Claude) |
| `contextcleaner.aiUsage.weeklyResetHour` | `0` | Hour of the weekly reset |
| `contextcleaner.aiUsage.sessionBudgetUsd` | `0` | Your own 5-hour budget; `0` uses the learned quota |
| `contextcleaner.aiUsage.weeklyBudgetUsd` | `0` | Your own weekly budget; `0` uses the learned quota |
| `contextcleaner.aiUsage.includeAntigravity` | `true` | Include Antigravity usage |
| `contextcleaner.aiUsage.showInStatusBar` | `true` | Show the usage meter in the status bar |
| `contextcleaner.aiUsage.claudeConfigDir` | | Custom Claude Code data folder |
| `contextcleaner.clean.tempFileMinAgeDays` | `2` | Minimum age of temp files offered by Deep Clean |
| `contextcleaner.statusBar.*` | | Show or hide individual status bar shortcuts |
| `contextcleaner.ratingPrompt.enabled` | `true` | Occasionally ask for a rating after a big cleanup |

## Privacy

Context Cleaner has no telemetry and makes no network requests. AI usage is computed from files already on your computer, and nothing is uploaded anywhere.

## FAQ

**Is it safe to run while my editor is open?**
Yes. Caches are rebuilt automatically. Files that are in use are skipped and reported. Restart the editor afterwards for the cleanest result.

**How accurate is the AI usage meter?**
Token counts are exact: they are the numbers each tool logged for every request. Neither Claude nor Antigravity stores your quota on disk, so percentages start as an estimate for Claude and as plain token totals for Antigravity. The first time a tool reports that you hit a limit, Context Cleaner learns your actual quota and the exact reset time from that event.

**Why does the Antigravity IDE show requests but no tokens?**
The Antigravity IDE does not write token counts to disk. The Antigravity agent and CLI do, so their usage is counted exactly.

**Does it work offline and in remote or WSL windows?**
It works fully offline. It cleans the machine the extension host runs on.

**Will Clean Current IDE log me out of anything?**
No. Credentials, settings and extensions are on the protected list.

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Ideas and questions go in [Discussions](https://github.com/AntonioCardenas/ContextCleaner/discussions).

If Context Cleaner freed up space for you, a [star on GitHub](https://github.com/AntonioCardenas/ContextCleaner) or a rating on the [Marketplace](https://marketplace.visualstudio.com/items?itemName=yeoudev.contextcleaner&ssr=false#review-details) or [Open VSX](https://open-vsx.org/extension/yeoudev/contextcleaner) helps other developers find it.

## License

[MIT](LICENSE.md)
