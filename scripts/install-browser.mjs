import { spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const cli = join(dirname(require.resolve('playwright/package.json')), 'cli.js')
const requested=process.argv.slice(2)
const browsers=requested.length?requested:['chromium']
if(browsers.some(id=>!['chromium','firefox','webkit'].includes(id)))throw new Error('Specify chromium, firefox or webkit')
const result = spawnSync(process.execPath, [cli, 'install', ...(browsers.includes('chromium')?['--only-shell']:[]), ...browsers], { stdio: 'inherit', env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: resolve('.playwright') } })
if (result.error) throw result.error
process.exitCode = result.status ?? 1
