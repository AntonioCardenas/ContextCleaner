# Deep clean every tool

**Deep Clean** scans every VS Code-family editor installed on this machine (VS Code, Insiders, VSCodium, Cursor, Windsurf, Antigravity), plus:

- Antigravity agent caches and logs
- GitHub Copilot cache
- JetBrains caches and indexes (off by default; projects re-index on next start)
- HuggingFace and PyTorch model downloads (off by default; they download again when needed)
- Your own temp files older than a few days (off by default)

Heavy or slow-to-rebuild items start unchecked, so nothing surprising happens.
