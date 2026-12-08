# Local comparison history

New quick comparisons and collection runs appear automatically on the History page. The All runs, Quick comparisons and Collection runs filters support URL/name search and local date ranges. Snapshots retains the existing capture and before/after comparison tools.

Each run stores its original configuration, timestamp, application version, outcome, comparison measurements and references to immutable snapshots. Expected-change approvals are saved separately from collection definitions. Opening a comparison loads its saved snapshots and recreates the visual diff and mask with the installed comparison engine; it does not contact either website. The original recorded measurements and DOM changes remain unchanged.

Collection runs are checkpointed during execution and finalized on completion or cancellation. An interrupted run is recovered as cancelled on the next startup, using its last successful checkpoint. A crash may lose results since that checkpoint.

Run again for a quick comparison uses the original live capture settings; Load original collection opens an editable copy of the original profile and concurrency, ready to run. Both create independent new records when executed. The original run is unchanged. History records are retained indefinitely until individually deleted. Deleting a run does not delete the underlying snapshots, which may be shared with other runs. The history page displays run-record storage size, excluding screenshots and DOM snapshot files. Previous versions did not preserve run membership, so existing snapshots are not retroactively grouped into fabricated history records.

History is stored in the application data directory under history/. Snapshots are under snapshots/. These files can contain sensitive website content, URLs and configuration. Keep the data directory private.

## Reviewing results and selective reruns

Live collection and historical results share a searchable, sortable results table with visual, DOM, redirect, HTTP status, capture error, expected, reviewed and unreviewed filters. Review decisions are stored separately from expected-change approvals: Reviewed acknowledges a result without classifying it as expected. Navigation warnings remain visible even after review. Next unreviewed navigates inspectable actionable results within the current filters.

Select individual comparisons or all filtered results, then rerun selected rows; dedicated category buttons rerun all warnings, changed comparisons or capture errors across the run, not just the visible filters. By default both sides are recaptured. Reuse original reference explicitly retains the immutable reference snapshot and captures only selected targets. Every selected row must have a matching saved reference when reuse is enabled; missing references cause an explicit error rather than a silent fresh capture. Reruns use original capture settings and browser pairs, not the current collection draft. Each rerun creates its own history entry, resets review decisions and records source run ID and reuse mode. Historical and CLI evidence continues to distinguish navigation warnings; HTML exports include review status and rerun provenance. A rerun only includes completed result rows, not unstarted comparisons from a cancelled run.

### Review workflow

Start reviewing opens the next inspectable unreviewed comparison across the complete run, in the selected sort order. DOM-only differences open the DOM list immediately. Mark expected or Mark unexpected saves a single decision atomically and automatically advances; Skip leaves the current decision unchanged, and Clear decision restores the original review state. Existing expected approvals and reviewed-only decisions remain readable (reviewed-only is shown as Unexpected). Older approved warning results still require explicit acknowledgement; navigation warnings are never hidden by a decision. Capture errors remain independently visible and can be rerun rather than reviewed as differences. Rerun mode reveals selection checkboxes and category actions; these are hidden during normal review. Warning and error details use modal dialogs, without expanding table rows. HTML evidence remains script-free with full-width warning/DOM details and a single review outcome.

Cancelling a collection immediately freezes its elapsed time and saves the completed comparisons as a cancelled run. The progress area shows cleanup separately; new runs and review actions remain locked until the browser and comparison workers have closed.

Cancellation force-kills the comparison pool's own Playwright browser servers, rather than waiting for browser/page shutdown. Normal runs close gracefully. A browser still launching is terminated when its server handle becomes available (launch timeout 15 seconds); unrelated browser instances and manually opened authentication sessions are never targeted. The comparison pool uses a private random loopback endpoint per browser.
