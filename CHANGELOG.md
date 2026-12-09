# website-comparison-runner

## 0.12.0

### Minor Changes

- fbefb17: Distinguish DOM text, attribute, structural, style and layout differences, filter the inspector by category and optionally ignore whitespace formatting or text differences without reducing default capture coverage.

## 0.11.0

### Minor Changes

- 890de88: Capture every attribute and accessible document element without silent truncation, including head, hidden elements, open shadow roots, templates and iframe documents. Compare literal values and prevent mixing incomplete legacy snapshots with new full DOM captures.

### Patch Changes

- 2082d95: Force-terminate browser processes owned by a cancelled collection instead of waiting for graceful shutdown, retaining partial comparison history and leaving unrelated browsers alone.

## 0.10.1

### Patch Changes

- a8ead49: Place authentication choices alongside paired URL and shared path inputs, remove duplicate authentication labels from results, and stop collection progress immediately on cancellation while safely cleaning up active browsers and workers.

## 0.10.0

### Minor Changes

- de4206c: Add a compact collection list with explicit creation, editing and direct runs; import, copy and export JSON configurations; convert compatible paired URLs to shared paths without changing comparison requests; persist collection parallelism; stabilise full-width workspace layout.
- 762344e: Choose with-auth and without-auth comparisons per collection page, with bulk actions, independent capture variants and variant-aware review and reruns. Retain advanced per-side session overrides for exceptional cases.

## 0.9.1

### Patch Changes

- 19283d8: Simplify comparison results with a compact filter bar, a dedicated automatic expected/unexpected review workflow, DOM-first inspection for DOM-only changes, separate metric colours and modal warning details that do not expand rows.

## 0.9.0

### Minor Changes

- 0bc22e8: Add encrypted authentication profiles with interactive browser sign-in, cookie and Playwright session imports, verification, independent reference/target defaults and per-URL overrides for protected website comparisons.

## 0.8.0

### Minor Changes

- 0894783: Add shared collection/history result filtering, sorting, review decisions, next-unreviewed navigation and selective reruns with optional immutable reference reuse and independent history evidence.

## 0.7.0

### Minor Changes

- be92658: Expose main-document redirects, unexpected destination URLs and non-success HTTP responses as navigation warnings in comparison results, saved history and HTML evidence. Retain rendered HTTP error pages for inspection instead of silently comparing an unintended page.

### Patch Changes

- d99fadc: Improve exported HTML evidence with full-width expandable DOM differences below each comparison, readable before/after values and separate DOM counts and notes.

## 0.6.0

### Minor Changes

- 7c848d7: Persist quick comparisons and collection runs locally, including original configuration, comparison summaries and review approvals. Reopen historical results and snapshots, filter and search runs, export evidence and reuse original settings.

### Patch Changes

- aac6fba: Keep the paired URL editor flat, with a single transient blank row and a browser regression test for consecutive pair entry, extra targets and saving.
- 3efce16: Use consistent styled progress indicators for collection runs and software update downloads, including an indeterminate state when download progress is not yet known.

## 0.5.0

### Minor Changes

- 3feb844: Simplify single-browser collection result labels, reuse isolated browser contexts, parallelize image and DOM comparison in worker threads, defer diff image encoding until inspection, and increase configurable collection concurrency.

### Patch Changes

- ca0930c: Automatically append a blank paired-URL editor row, ignore empty rows when saving or running collections, and show actionable field validation near the collection controls.

## 0.4.0

### Minor Changes

- 2f028aa: Automatically detect installed browsers on startup, limit comparison selectors to available browsers, make collection browser matrices opt-in, support discovery using the selected browser, and improve collection progress feedback.
- d95974a: Open comparisons in a dedicated full-window workspace, simplify scrolling, add screenshot panning and first-difference navigation, improve DOM inspection, default new comparisons to zero colour tolerance, center quick comparison actions, and introduce a logo and maximized startup.

  Compact URL collection editing into single-line pairs with inline target actions, remove nested URL-list scrolling, and tighten application spacing.

  Check and download application updates automatically, add in-app restart and install with an unsigned-release confirmation, and display consistent status, version and distribution labels.

## 0.3.0

### Minor Changes

- b111b60: Move browser binaries out of the installer and add managed downloads, repair, removal and system browser detection.
- cc0a1dc: Run URL collections across explicit same-browser and cross-browser matrices, reuse reference captures per browser, and include browser pairs in result filters and reports.
- d40e381: Support independent reference and target browser selection, including Chromium, system Chrome/Edge, Firefox and WebKit, and retain browser identity and version on captured snapshots.

## 0.2.0

### Minor Changes

- b2d5774: Add reusable paired URL collections, bulk URL list mapping, clickable DOM changes with screenshot outlines and copyable selectors, toggleable visual difference highlights, fit-to-page and zoom controls, and clearer percentage-based colour tolerance settings.

### Patch Changes

- 41da9ef: Fix packaged visual comparisons, adopt the compact dark desktop interface, and streamline distribution to a single Windows installer with a bundled headless browser. Introduce versioned GitHub Releases.

## 0.1.0

Initial development version (not a published release).
