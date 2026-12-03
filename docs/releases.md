# Distribution and releases

Windows x64 NSIS is the only new distribution format. PR CI runs checks and tests and builds a self-contained per-user development installer. It uses normal compression and omits differential packaging; artifacts expire after seven days.

## Changesets

Add a changeset to each user-facing feature or fix using `pnpm changeset`. The root desktop application is the single versioned release unit. The internal core is bundled as source. The root package stays private to prevent npm publishing.

When a feature is merged, the release workflow validates master and the Changesets action opens or updates the version PR. Merge that PR to approve the next version. The next successful master validation builds a normal compressed production installer, attaches it with its blockmap and latest.yml to the GitHub Release tagged v<version>, and uploads the same files as a CI artifact. Release notes come from CHANGELOG.md. Existing releases are not overwritten. Use the release workflow's manual trigger on master to retry an unpublished current version.

GitHub Actions must be allowed to create pull requests in repository Settings → Actions → General. Version PRs made using GITHUB_TOKEN may not trigger PR CI; manually run CI against the version branch if necessary. The subsequent master validation is mandatory. Both private and public repositories can host releases. A private release requires an authorised GitHub account to download; no repository token is embedded in the executable.

Installed Windows builds check the public GitHub release feed on startup and every four hours, download available stable updates through electron-updater, and offer Restart and install in the application. Its checksum and configured publisher checks remain enabled; unsigned releases require explicit confirmation before execution and never install silently on exit. Signed builds with a configured publisher can install on normal exit when no capture or browser operation is active. Portable and development builds do not auto-update. Existing versions without this feature require a one-time manual upgrade. Windows SmartScreen may still warn about unsigned installers.

Previously downloaded portable executables keep their separate data directory. Existing portable snapshots and profiles are not automatically migrated.

## Version-only PR validation

The required `windows` check retains its name. Changesets PRs from the repository's `changeset-release/master` branch, authored by github-actions[bot], can use a fast Ubuntu check only when the diff contains a root package version bump, matching changelog entry and consumed Changeset files, with no other package fields changed. Any lockfile, dependency, workflow or source change requires the full Windows job. The first version PR adding a lockfile therefore still runs full CI. Master always runs full validation; it builds either a development installer or a production release installer, never both for the same workflow run. Manual CI runs still build a development installer. No branch protection change is required if `windows` is already the required check.

## CI download caches and browser coverage

The Windows CI, development installer and production installer jobs share a setup action. It caches the pnpm package store, Electron distribution downloads and (for packaging jobs) electron-builder's installer tools. The Linux version job caches its pnpm store too. Dependencies are installed from the committed lockfile; dependency changes must update that lockfile. Cache keys include platform and architecture; Electron caches are invalidated by lockfile changes. Playwright caches are keyed by the installed Playwright version and required browser set. The browser installation command still runs to validate/repair missing binaries. The first successful run populates caches; subsequent runs can restore them subject to GitHub's branch scope and eviction policy. PR caches are not promoted into trusted master release builds.

PRs containing only renderer or documentation changes run the Chromium smoke test plus capture and UI regression tests. Core, browser, preload, main-process, dependency, test, build and unknown changes run all three supported managed browsers. Master and manually dispatched CI always test Chromium, Firefox and WebKit, except the existing independently verified version-only PR shortcut. The required check name is unchanged. Cached data is limited to dependency and tool downloads, never application build output, installer artifacts, secrets or captured websites. Every installer is rebuilt from the checked-out revision. Installer format and compression remain unchanged.
