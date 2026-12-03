# Capture engine

Run pnpm browser:install before local development. Windows packaging bundles the Playwright Chromium revision. Each capture uses a new browser context, a fixed viewport and reduced motion. DOM capture is currently limited to the main document and 10,000 elements; iframe and shadow root capture are not supported. Captures may include sensitive website content; do not share them without review. Full-page images are bounded. Login and historical persistence follow in later changes.
