# Contributing to Context Cleaner

Thanks for helping. Bug reports, new cache locations, MCP config formats and translations are all welcome.

## Getting started

```bash
git clone https://github.com/AntonioCardenas/ContextCleaner.git
cd ContextCleaner
npm install
npm run compile
```

Press **F5** in VS Code to launch an Extension Development Host with your build.

## Tests

```bash
npm run test:unit   # fast tests for the cleaner, MCP parsing and AI usage (plain Node)
npm test            # compiles, lints, then runs the extension inside VS Code
```

Code that does not need the `vscode` API lives in `src/core/` and `src/aiUsage/` so it can be tested without VS Code.

## Adding something to clean

Everything the cleaner may delete is listed in [`src/core/targets.ts`](src/core/targets.ts). A new entry must:

1. Point at a folder whose contents the owning tool recreates on its own.
2. Never contain settings, credentials, extensions, chat history or agent memory.
3. Start unchecked (`defaultChecked: false`) if rebuilding it is slow or downloads data.
4. Come with a test in [`src/test/unit/cleaner.test.ts`](src/test/unit/cleaner.test.ts).

[`src/core/safety.ts`](src/core/safety.ts) re-checks every path before deletion. If you think a protected name should be removable, open an issue first.

## Pull requests

- Keep changes focused and describe how you tested them.
- Run `npm run lint` and `npm run test:unit` before pushing.
- No emojis in code, UI text or docs, please. The project keeps a plain-text style.
