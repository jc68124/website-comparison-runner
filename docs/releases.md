# Distribution and updates

Windows x64 NSIS is the only new distribution format. PR CI runs checks and tests, installs the Chromium headless shell, runs a browser smoke test, and builds a self-contained per-user development installer. It uses normal compression for a smaller installer and disables differential packaging to reduce build time. GitHub does not recompress the installer on upload. Artifacts are retained for seven days. For local development only, pnpm package:win:fast uses store compression when download size does not matter.

Releases are manually dispatched from master only after the repo is public; the workflow creates a draft for human approval. Production builds use normal compression and include the installer, blockmap and update metadata where generated. No repository token is embedded in the executable.

Update checks use GitHub's public release feed. The private repository will not provide an unauthenticated update feed. Unsigned distributions require manually downloading the installer. Automatic installation is disabled unless a Windows signing publisher is explicitly configured in app-update.yml; configure signing and publisherName in electron-builder, verify signature rejection and update/restart behaviour on Windows, and then publish a signed release. The current workflow deliberately builds unsigned test artifacts. Never bypass verification or embed credentials to access a private feed.

Previously downloaded portable executables remain usable. They have a separate adjacent data directory, which is not automatically migrated to the installed application's userData. Keep it if it contains snapshots or profiles you need.
