# Distribution and updates

PRs build Windows x64 NSIS and portable artifacts. Releases are manually dispatched from master only after the repo is public; the workflow creates a draft for human approval. No repository token is embedded in the executable.

Update checks use GitHub's public release feed. The private repository will not provide an unauthenticated update feed. Portable and unsigned distributions require manually downloading the replacement. Automatic installation is disabled unless a Windows signing publisher is explicitly configured in app-update.yml; configure signing and publisherName in electron-builder, verify signature rejection and update/restart behaviour on Windows, and then publish a signed release. The current workflow deliberately builds unsigned test artifacts. Never bypass verification or embed credentials to access a private feed. Preserve the portable data directory when replacing the executable.
