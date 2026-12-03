# Website Comparison Runner

Local-first desktop website comparison and regression testing.

## Development

Node 24 and pnpm 10 are required for development only.

```sh
corepack enable
pnpm install
pnpm dev
pnpm check
pnpm test
pnpm package:win
```

Windows x64 installer and portable executable builds are written to `release/`.
PR CI produces artifacts without publishing releases. The public GitHub release
feed is configured for future use; no access tokens are shipped to clients.
This foundation is not yet a working comparison engine.

## Architecture

- `packages/core`: platform-independent capture/comparison contracts.
- `src/main`: trusted Electron process, local storage and job orchestration.
- `src/preload`: narrow typed bridge; no arbitrary IPC or filesystem access.
- `src/renderer`: React/Tailwind application; never renders remote pages directly.
- Remote sites will be captured by isolated Playwright contexts.

Snapshots and settings must remain outside application binaries. Captures are
immutable; comparisons reference capture IDs. Never commit credentials or captured
website data. Only compare sites you are authorised to test.
