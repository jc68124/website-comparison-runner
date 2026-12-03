# Website Comparison Runner

Local-first desktop website comparison and regression testing.

## Development

Node 24 and pnpm 10 are required for development only.

```sh
corepack enable
pnpm install
pnpm browser:install
pnpm dev
pnpm check
pnpm test
pnpm package:win:dev
```

Windows x64 per-user NSIS installers are written to `release/`. PR CI uploads a compressed development installer as the `windows-x64` artifact without publishing releases. The installer excludes browser binaries. Download Chromium in Settings → Browsers before your first comparison; no separate Node.js installation is needed. Run `pnpm package:win` for a normal compressed release installer with update metadata. Single-file portable builds are discontinued. The public GitHub release feed is configured for future use; no access tokens are shipped to clients.

## Architecture

- `packages/core`: platform-independent capture/comparison contracts.
- `src/main`: trusted Electron process, local storage and job orchestration.
- `src/preload`: narrow typed bridge; no arbitrary IPC or filesystem access.
- `src/renderer`: React/Tailwind application; never renders remote pages directly.
- Remote sites will be captured by isolated Playwright contexts.

Snapshots and settings must remain outside application binaries. Captures are
immutable; comparisons reference capture IDs. Never commit credentials or captured
website data. Only compare sites you are authorised to test.

## Releases

Use `pnpm changeset` to record user-facing changes. Merge the generated version PR to build and publish a versioned Windows installer on GitHub. See [release documentation](docs/releases.md). The project is not published to npm.
