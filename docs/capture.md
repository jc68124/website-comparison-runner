Browser provisioning: install Chromium from Settings → Browsers. For development run pnpm browser:install. Playwright-managed browsers are stored separately from the installed app. Chrome and Edge are system installations; never overwritten.

# Capture engine

Run pnpm browser:install before local development. Windows packaging bundles only the Playwright Chromium headless shell and required helpers. Capture and discovery both use headless Chromium without a browser channel override. A smoke test verifies the browser can start and capture a screenshot in CI. Headed mode would require revisiting browser provisioning. Each capture uses a new browser context, a fixed viewport and reduced motion. DOM capture is currently limited to the main document and 10,000 elements; iframe and shadow root capture are not supported. Captures may include sensitive website content; do not share them without review. Full-page images are bounded. Login and historical persistence follow in later changes.


Reference and target browser choices are independent. Supported IDs: chromium, chrome, edge, firefox, webkit. Snapshots without browser metadata are interpreted as Chromium. Cross-browser changes are reported rather than suppressed; WebKit is not identical to Safari. Discovery still uses Chromium.


Collection runs reuse one headless browser process per selected browser, with a fresh isolated context per capture. Up to eight parallel page groups can run; the default is four. Up to two CPU comparison workers handle pixel and DOM comparison, and summary results avoid generating PNG diff/mask images until inspection. All capture settings and comparison thresholds are unchanged. Cancel closes the browser pool and comparison workers. Large full-page screenshots and server load can limit useful concurrency.

## Navigation warnings

Main-document HTTP redirects, non-2xx responses and unexpected destination changes are recorded with the capture. A redirect warning includes the followed status and URLs, even when the destination returns 200. HTTP error pages are captured when renderable and flagged independently of visual/DOM differences. Browser/network failures that prevent capture remain capture errors. Intentionally navigating through a configured browser journey is not treated as an unexpected URL change, but HTTP redirects and non-success responses during the journey still warn. Subresource and iframe responses do not generate main-document navigation warnings. Fragment-only changes are ignored unless an HTTP redirect occurred.

Comparison results, new run history and HTML evidence display navigation warnings for the reference and target independently. Expected-change approval does not remove the warning. The CLI treats non-success document responses as failed checks, while redirects remain warnings unless another configured gate fails. Old individual snapshots may show a destination mismatch when inspected, but older stored run summaries did not record redirect chains or navigation warnings and cannot reconstruct them retroactively without recapture.
