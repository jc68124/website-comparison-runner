import assert from 'node:assert/strict'
import { resolve } from 'node:path'
process.env.PLAYWRIGHT_BROWSERS_PATH = resolve('.playwright')
const playwright = await import('playwright')
const ids=process.argv.slice(2).length?process.argv.slice(2):['chromium']
for(const id of ids){
if(!['chromium','firefox','webkit'].includes(id))throw new Error('Invalid smoke browser')
const browser = await playwright[id].launch({ headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 240 } })
  await page.setContent('<main><h1>Browser smoke test</h1></main>')
  assert.equal(await page.locator('h1').textContent(), 'Browser smoke test')
  const screenshot = await page.screenshot()
  assert.equal(screenshot.subarray(1, 4).toString(), 'PNG')
  console.log(''+id+' screenshot smoke test passed')
} finally {
  await browser.close()
}

}
