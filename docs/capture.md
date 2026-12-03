Browser provisioning: install Chromium from Settings → Browsers. For development run pnpm browser:install. Playwright-managed browsers are stored separately from the installed app. Chrome and Edge are system installations; never overwritten.

# Capture engine

Run pnpm browser:install before local development. Windows packaging bundles only the Playwright Chromium headless shell and required helpers. Capture and discovery both use headless Chromium without a browser channel override. A smoke test verifies the browser can start and capture a screenshot in CI. Headed mode would require revisiting browser provisioning. Each capture uses a new browser context, a fixed viewport and reduced motion. DOM capture is currently limited to the main document and 10,000 elements; iframe and shadow root capture are not supported. Captures may include sensitive website content; do not share them without review. Full-page images are bounded. Login and historical persistence follow in later changes.
