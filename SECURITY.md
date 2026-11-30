# Security Policy

Context Cleaner deletes files and edits MCP configuration files, so safety bugs are treated as security issues.

## Reporting a vulnerability

Please report privately through [GitHub Security Advisories](https://github.com/AntonioCardenas/ContextCleaner/security/advisories/new) rather than a public issue. Include the editor, operating system and the path involved.

Examples of what to report:

- A path outside the documented cache folders being deleted or offered for deletion.
- Settings, credentials, extensions, chat history or agent memory being removed.
- An MCP config file being corrupted or losing data when a server is toggled.

## Data handling

Context Cleaner has no telemetry and makes no network requests. AI usage is computed from log files already on your machine.
