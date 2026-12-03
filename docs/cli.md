# Headless automation

Install project dependencies and run `pnpm browser:install`. On Linux ensure Playwright system dependencies are installed (for example `pnpm exec playwright install-deps chromium` on a supported distribution).

```sh
pnpm cli --profile examples/profile.json --out comparison-results --max-diff 0.01 --fail-dom
```

The max-diff argument is the maximum changed-pixel ratio (0.01 = 1%). The profile tolerance is Pixelmatch colour sensitivity, not the pass threshold. Exit status 0 means all configured checks passed; 1 means a capture or comparison failed a gate; 2 means setup or configuration failed. Each run creates an isolated folder with screenshots, DOM JSON, difference images and HTML/JSON evidence.

## CI

Run the CLI as a separate job after deployment, then upload comparison-results as a restricted artifact even on failure. Use CI secrets mapped to WCR_SECRET_* for browser journey credentials. Reports and screenshots may contain sensitive information; don't publish them publicly.

## Cypress

Keep existing Cypress suites independent. A Cypress Node task or CI step can invoke the CLI with a fixed profile path and inspect its exit code, or call it as a separate command before or after functional tests. Do not pass arbitrary browser-supplied shell commands into cy.task. This is an integration recipe, not a published Cypress plugin.

The CLI requires Node and project dependencies today; desktop installations are standalone. A separate npm CLI distribution is future work.


Optional profile `browserPairs`: `[{"reference":"chromium","target":"firefox"},{"reference":"chromium","target":"webkit"}]`. Each URL pair runs against every selected browser pair; identical reference browsers share the reference capture. Install managed browsers with `pnpm browser:install chromium firefox webkit`. System Chrome/Edge must already be installed. Browser identity is recorded in JSON and HTML results. Old profiles default to Chromium.
