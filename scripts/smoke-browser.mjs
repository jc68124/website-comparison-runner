import assert from 'node:assert/strict'
import { resolve } from 'node:path'
process.env.PLAYWRIGHT_BROWSERS_PATH = resolve('.playwright')
const { chromium } = await import('playwright')
const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 240 } })
  await page.setContent('<main><h1>Browser smoke test</h1></main>')
  assert.equal(await page.locator('h1').textContent(), 'Browser smoke test')
  const screenshot = await page.screenshot()
  assert.equal(screenshot.subarray(1, 4).toString(), 'PNG')
  console.log('Bundled Chromium headless shell smoke test passed')
} finally {
  await browser.close()
}
