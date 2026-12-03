# Architecture and distribution

The renderer is unprivileged. The preload bridge exposes explicitly typed methods;
main validates payloads and sender identity. Browser automation runs outside the UI
and never grants remote sites Electron privileges. Persist only necessary data;
screenshots and DOM may contain personal information or secrets.

Snapshot metadata records the browser version, capture settings, URL, time and
eventual fingerprint. Snapshot artifacts are immutable. Historical comparisons
must not silently recapture a reference. Store data under userData (or beside the
portable executable), not inside the installed application. SQLite migrations and
retention are planned.

The installer uses per-user NSIS. CI builds unsigned test artifacts. Public
releases can later use GitHub's public release feed, with no token in the app.
The repository is currently private: automated update downloads are not enabled.
Use signing and explicit release approval before enabling automatic updates.
Portable replacement is a separate task; do not overwrite a running executable.
Commit a generated pnpm lockfile before moving CI to frozen installs.
