# Distribution and releases

Windows x64 NSIS is the only new distribution format. PR CI runs checks and tests and builds a self-contained per-user development installer. It uses normal compression and omits differential packaging; artifacts expire after seven days.

## Changesets

Add a changeset to each user-facing feature or fix using `pnpm changeset`. The root desktop application is the single versioned release unit. The internal core is bundled as source. The root package stays private to prevent npm publishing.

When a feature is merged, the release workflow validates master and the Changesets action opens or updates the version PR. Merge that PR to approve the next version. The next successful master validation builds a normal compressed production installer, attaches it with its blockmap and latest.yml to the GitHub Release tagged v<version>, and uploads the same files as a CI artifact. Release notes come from CHANGELOG.md. Existing releases are not overwritten. Use the release workflow's manual trigger on master to retry an unpublished current version.

GitHub Actions must be allowed to create pull requests in repository Settings → Actions → General. Version PRs made using GITHUB_TOKEN may not trigger PR CI; manually run CI against the version branch if necessary. The subsequent master validation is mandatory. Both private and public repositories can host releases. A private release requires an authorised GitHub account to download; no repository token is embedded in the executable.

Automatic installation remains disabled unless a Windows signing publisher is explicitly configured. Current installers are unsigned; users must download and install manually until signing is configured and the update path verified. Public releases will become accessible without authentication when the repository is made public.

Previously downloaded portable executables keep their separate data directory. Existing portable snapshots and profiles are not automatically migrated.
