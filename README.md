<p align="center">
  <img src="media/banner.png" alt="Context Cleaner: free disk space, reset AI context, know your AI limits" width="900">
</p>

<p align="center">
  <a href="https://marketplace.visualstudio.com/items?itemName=yeoudev.contextcleaner"><img src="https://vsmarketplacebadges.dev/version-short/yeoudev.contextcleaner.svg?label=VS%20Marketplace&color=0078d4" alt="Visual Studio Marketplace version"></a>
  <a href="https://open-vsx.org/extension/yeoudev/contextcleaner"><img src="https://img.shields.io/open-vsx/dt/yeoudev/contextcleaner?label=Open%20VSX%20downloads&color=a60ee5" alt="Open VSX downloads"></a>
  <a href="https://github.com/AntonioCardenas/ContextCleaner/blob/main/LICENSE.md"><img src="https://img.shields.io/github/license/AntonioCardenas/ContextCleaner?color=64748b" alt="MIT license"></a>
</p>

<p align="center">
  <b>Free disk space, reset AI context, see every MCP server, and know exactly how much of your Claude Code and Antigravity quota is left.</b><br>
  For VS Code, Cursor, Windsurf, Antigravity and VSCodium. Free, open source, no telemetry.
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> &nbsp;|&nbsp;
  <a href="#safe-cache-cleaning">Cleaning</a> &nbsp;|&nbsp;
  <a href="#ai-usage-meter">AI usage</a> &nbsp;|&nbsp;
  <a href="#mcp-inspector">MCP Inspector</a> &nbsp;|&nbsp;
  <a href="#what-is-never-touched">Safety</a> &nbsp;|&nbsp;
  <a href="#faq">FAQ</a> &nbsp;|&nbsp;
  <a href="https://github.com/AntonioCardenas/ContextCleaner/blob/main/README.es.md">Español</a>
</p>

---

## Why Context Cleaner

| Your editor slowly fills up | Your AI limits feel random | Your MCP servers are scattered |
|---|---|---|
| Cache, Code Cache, GPUCache, compiled code, old extension packages, logs and crash dumps pile up in every editor you have installed. | Claude Code and Antigravity cut you off, but neither shows how close you are or when the window resets. | VS Code, Cursor, Windsurf, Antigravity, Claude Code and Gemini CLI each keep their own MCP config. |
| **Scan, see sizes, delete only what you check.** | **Exact token counts and your real quota, learned from your own limits.** | **One list of every server, with on and off switches.** |

## Quick start

1. Install from the [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=yeoudev.contextcleaner) or [Open VSX](https://open-vsx.org/extension/yeoudev/contextcleaner) (Cursor, Windsurf, Antigravity, VSCodium), or run `ext install yeoudev.contextcleaner` from Quick Open.
2. Press **Ctrl+Alt+C** (**Cmd+Alt+C** on macOS), or click **Cleaner** in the status bar.
3. Pick **Clean Current IDE**. Nothing is deleted until you review the list and confirm.

## Safe cache cleaning

<p align="center"><img src="media/clean-scan.png" alt="Clean Current IDE shows every cache with its size before anything is deleted" width="760"></p>

- **Scan first.** Every cache is listed with its real size. You check what goes and confirm once, then Context Cleaner reports the space it freed.
- **Clean Current IDE** covers the editor you are using: Cache, Code Cache, GPUCache, CachedData, downloaded extension packages, logs and crash reports.
- **Deep Clean** covers every VS Code-family editor installed, the Antigravity agent, the GitHub Copilot cache, JetBrains caches, HuggingFace and PyTorch model downloads, and your own old temp files.
- **Opt-in for anything heavy.** Model downloads, JetBrains indexes and temp files start unchecked.
- **Clear Workspace Context** resets saved extension state, AI chat sessions and agent memory for one workspace or all of them, when an assistant keeps bringing back stale context.

## AI usage meter

<p align="center"><img src="media/ai-usage.png" alt="AI Usage panel with the current 5-hour window, the week, daily cost and usage by model and project" width="760"></p>

- **Exact numbers.** Token counts come straight from the logs Claude Code and Antigravity keep on your machine, de-duplicated the way the tools write them.
- **Your real quota, learned automatically.** When a tool reports that you hit a limit, Context Cleaner records how much you had used in that window and the exact reset time the tool gave. From then on, percentages are measured against your actual quota instead of a guess.
- **Claude Code:** current 5-hour window, the week, API-equivalent cost, and breakdowns by day, model and project.
- **Antigravity:** Gemini models and third-party models (Claude and others) tracked separately, each with its own quota, plus request counts for the Antigravity IDE.
- **At a glance:** a status bar meter turns yellow at 80% and red at 95%.

<details>
<summary><b>How the numbers stay accurate</b></summary>

1. Claude Code writes the token usage of every request to `~/.claude/projects`. The Antigravity agent writes it to `~/.gemini/antigravity`. Context Cleaner reads only the new lines each time.
2. Both tools also log when you hit a limit, for example "You've hit your 5-hour limit, resets 10pm" or "Individual quota reached. Resets in 4h12m".
3. Your usage from the start of that window up to the moment of the limit is your real quota. The reset time anchors the window exactly.
4. Until a limit has been seen, Claude Code percentages use a plan estimate (labeled as such) and Antigravity shows token totals only.

Nothing is sent anywhere. The Antigravity IDE does not write token counts to disk, so only its request counts are shown.
</details>

## MCP Inspector

<p align="center"><img src="media/mcp-inspector.png" alt="MCP Inspector lists servers from every tool, grouped by config file" width="760"></p>

- **Every config in one list:** VS Code (user and workspace), Cursor, Windsurf, Antigravity, Claude Code (user and project), Claude Desktop, Gemini CLI, Cline and Roo Code.
- **Turn servers on or off** where the tool supports it. Comments and formatting in your JSON and JSONC files are kept exactly as they were.
- **Jump to a server's definition** or copy its launch command from any entry.
- **Project-aware:** servers that match the current project (Angular, React, Python, Go and more) are marked.

## Also included

| Feature | What it does |
|---|---|
| Session Manager | Back up and restore browser profiles (Chrome, Edge, Brave, Opera), Antigravity app data and JetBrains IDE settings |
| Browser Recordings | Delete Antigravity browser recordings now, or every day or week |
| Status bar shortcuts | Pin one-click buttons for the actions you use most |
| Getting Started walkthrough | A guided tour under Welcome > Walkthroughs |

## What is never touched

Every path is checked again against a protected list right before it is removed.

| Removed only when you check it | Never touched |
|---|---|
| Editor caches: Cache, Code Cache, GPUCache, CachedData, CachedExtensionVSIXs | Settings, keybindings, snippets and profiles (`User/`) |
| Editor logs and crash reports | Installed extensions |
| macOS cache folders for each editor | Workspace state, except through Clear Workspace Context |
| Antigravity agent cache and logs | Antigravity conversations, brain, worktrees and knowledge |
| GitHub Copilot cache | MCP config files (`mcp.json`, `mcp_config.json`) |
| JetBrains caches and indexes (opt-in) | Credentials and tokens (`oauth_creds.json`, HuggingFace `token`) |
| HuggingFace and PyTorch model downloads (opt-in) | Browser profiles, including Antigravity's |
| Your temp files older than 2 days (opt-in) | JetBrains Local History |

## Supported editors and tools

| Editor or tool | Cache cleaning | Clear context | MCP configs read | Usage tracked |
|---|:---:|:---:|:---:|:---:|
| VS Code and VS Code Insiders | Yes | Yes | Yes | |
| Cursor | Yes | Yes | Yes | |
| Windsurf | Yes | Yes | Yes | |
| Antigravity | Yes | Yes | Yes | Yes |
| VSCodium | Yes | Yes | Yes | |
| JetBrains IDEs | Deep Clean | | | |
| Claude Code | | | Yes | Yes |
| Claude Desktop, Gemini CLI, Cline, Roo Code | | | Yes | |

Every feature, including the AI usage meter, runs in any of these editors on Windows, macOS and Linux (VS Code 1.90 or newer).

<details>
<summary><b>Commands</b></summary>

Open the Command Palette and type **Context Cleaner**.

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
</details>

<details>
<summary><b>Settings</b></summary>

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
| `contextcleaner.aiUsage.refreshIntervalSeconds` | `60` | How often new log lines are read |
| `contextcleaner.clean.tempFileMinAgeDays` | `2` | Minimum age of temp files offered by Deep Clean |
| `contextcleaner.statusBar.*` | | Show or hide individual status bar shortcuts |
| `contextcleaner.ratingPrompt.enabled` | `true` | Occasionally ask for a rating after a big cleanup |
</details>

## Privacy

No telemetry, no accounts, no network requests. Everything Context Cleaner shows is computed from files already on your computer.

## FAQ

<details>
<summary><b>Is it safe to run while my editor is open?</b></summary>

Yes. Caches are rebuilt automatically, and files that are in use are skipped and reported. Restart the editor afterwards for the cleanest result.
</details>

<details>
<summary><b>Will cleaning log me out or remove my extensions?</b></summary>

No. Credentials, settings and extensions are on the protected list and are never offered for deletion.
</details>

<details>
<summary><b>How accurate is the AI usage meter?</b></summary>

Token counts are exact: they are the numbers each tool logged for every request. Percentages become exact for your account the first time a tool reports that you hit a limit. Before that, Claude Code uses a labeled plan estimate and Antigravity shows token totals.
</details>

<details>
<summary><b>Why does the Antigravity IDE show requests but no tokens?</b></summary>

The Antigravity IDE does not write token counts to disk. The Antigravity agent and CLI do, so their usage is counted exactly.
</details>

<details>
<summary><b>Does it work offline, or in remote and WSL windows?</b></summary>

It works fully offline. It cleans and measures the machine the extension host runs on.
</details>

## Support the project

If Context Cleaner freed up space or saved you from a surprise limit, you can help other developers find it:

- [Star it on GitHub](https://github.com/AntonioCardenas/ContextCleaner)
- Rate it on the [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=yeoudev.contextcleaner&ssr=false#review-details) or [Open VSX](https://open-vsx.org/extension/yeoudev/contextcleaner)
- Report a cache it missed or an MCP format it doesn't read in [Issues](https://github.com/AntonioCardenas/ContextCleaner/issues), or share ideas in [Discussions](https://github.com/AntonioCardenas/ContextCleaner/discussions)

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE.md)
