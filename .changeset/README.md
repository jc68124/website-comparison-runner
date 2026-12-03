# Changesets

Run `pnpm changeset` for a user-facing change and commit the generated Markdown file in the feature PR. Choose patch, minor, or major for the desktop application. The internal core remains source code in packages/core and is bundled into the application; it does not have an independent release train.

After merging into master, successful CI allows the Changesets action to create or update a version PR. Merge that PR to bump package.json and generate CHANGELOG.md. The subsequent successful master build publishes the installer, blockmap, and latest.yml to a versioned GitHub Release. No npm package is published.

For automation-created version PRs, GitHub repository settings must permit Actions to create pull requests. The default GITHUB_TOKEN may not trigger PR workflows; manually dispatch CI on the version branch if needed. Master is always validated before release.
