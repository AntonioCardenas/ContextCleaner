# ContextCleaner

**ContextCleaner** is a powerful VS Code extension designed to help developers maintain a clean and efficient development environment. It goes beyond simple temporary file deletion, offering advanced tools for managing IDE context, browser sessions, network settings, and AI configuration.

## Features

###  System Cleaner
Keep your development machine running smoothly by removing unnecessary clutter.
*   **Temp Files**: Cleans system temporary files.
*   **Prefetch**: Clears Windows prefetch data to potentially improve privacy/performance.
*   **Application Traces**: Specifically targets cache and traces from development tools like Antigravity, JetBrains IDEs, VS Code, and Cursor.
*   **Dry Run Support**: Preview what will be deleted before taking action.

###  Session Manager
Manage and safeguard your browser and application profiles.
*   **Backup**: Create "Light" (Cookies, Login Data, Preferences) or "Full" backups of your browser profiles (Chrome, Edge, Brave, Opera). Also supports backing up Antigravity Desktop and JetBrains IDE configurations.
*   **Restore**: Easily restore previous sessions to the correct location.
*   **Privacy-Focused**: Filenames are sanitized and timestamped.

###  Region Inspector
Verify your browser and network environment settings.
*   **IP Leak Check**: Optional pre-check to verify your public IP and WebRTC leaks.
*   **Region Verification**: Launches specific browser profiles to Google's country association page to verify how services perceive your location.

###  Context Cleaner
Manage the "memory" of your IDE to fix state-related bugs or free up space.
*   **Current Workspace**: Wipes extension data/state for the currently open project.
*   **All Workspaces**: Performs a "Factory Reset" of extension storage for *all* projects ever opened.

###  MCP Inspector
Debug and inspect your Model Context Protocol (MCP) setup.
*   **Config Reader**: Reads MCP configurations from Claude Desktop, Antigravity (Gemini CLI), and JetBrains IDEs.
*   **Workspace Aware**: Filters MCPs by relevance to your current project (Angular, React, Python, etc.).
*   **Command Export**: Select a server to copy its launch command to the clipboard for testing or manual execution.

## Supported IDEs & Tools

| IDE/Tool | Cleaner | Session Manager | MCP Inspector |
|----------|---------|-----------------|---------------|
| VS Code | ✅ | ✅ | ✅ |
| Cursor | ✅ | ✅ | ✅ |
| Antigravity (Gemini) | ✅ | ✅ | ✅ |
| WebStorm / JetBrains | ✅ | ✅ | ✅ |

## Commands

*   `ContextCleaner: Main Menu` - Open the central dashboard.
*   `ContextCleaner: System Cleaner` - Run the file cleaning utilities.
*   `ContextCleaner: Session Manager` - Backup or restore profiles.
*   `ContextCleaner: Region Inspector` - Check region/IP status.
*   `ContextCleaner: Clear Workspace Context` - Reset IDE storage.
*   `ContextCleaner: Show Active MCPs` - Inspect MCP server configurations.

## Requirements

*   **VS Code**: Version 1.80.0 or higher.
*   **OS**: Windows, macOS, or Linux (some features like Network Reset vary by OS).

## Extension Settings

No additional configuration is required. The extension auto-detects installed browsers and standard paths.

## Known Issues

*   **Network Reset on macOS/Linux**: Some commands (like DNS flush) may require `sudo` and cannot be run automatically from VS Code. The extension will provide the command to run in your terminal.
*   **Browser Locking**: Ensure browsers are fully closed before restoring a profile to avoid file lock errors.

---

## License

This project is open source.

### Icons Attribution

This project uses icons from [Phosphor Icons](https://phosphoricons.com/).

> **Phosphor Icons** - MIT License
> 
> Copyright (c) 2023 Phosphor Icons
> 
> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

---

**Enjoy a cleaner context!**
