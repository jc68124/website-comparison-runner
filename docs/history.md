# Local comparison history

New quick comparisons and collection runs appear automatically on the History page. The All runs, Quick comparisons and Collection runs filters support URL/name search and local date ranges. Snapshots retains the existing capture and before/after comparison tools.

Each run stores its original configuration, timestamp, application version, outcome, comparison measurements and references to immutable snapshots. Expected-change approvals are saved separately from collection definitions. Opening a comparison loads its saved snapshots and recreates the visual diff and mask with the installed comparison engine; it does not contact either website. The original recorded measurements and DOM changes remain unchanged.

Collection runs are checkpointed during execution and finalized on completion or cancellation. An interrupted run is recovered as cancelled on the next startup, using its last successful checkpoint. A crash may lose results since that checkpoint.

Run again for a quick comparison uses the original live capture settings; Load original collection opens an editable copy of the original profile and concurrency, ready to run. Both create independent new records when executed. The original run is unchanged. History records are retained indefinitely until individually deleted. Deleting a run does not delete the underlying snapshots, which may be shared with other runs. The history page displays run-record storage size, excluding screenshots and DOM snapshot files. Previous versions did not preserve run membership, so existing snapshots are not retroactively grouped into fabricated history records.

History is stored in the application data directory under history/. Snapshots are under snapshots/. These files can contain sensitive website content, URLs and configuration. Keep the data directory private.
