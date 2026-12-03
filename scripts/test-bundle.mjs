import { build } from 'esbuild'
import { spawnSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import electron from 'electron'
import { bundleOptions } from './bundle-options.mjs'

const dir = await mkdtemp(resolve('.bundle-test-'))
try {
  const outfile = join(dir, 'visual.test.cjs')
  await build({ ...bundleOptions, entryPoints: ['packages/core/test/visual.test.ts'], outfile })
  await build({ ...bundleOptions, external: [], entryPoints: ['src/main/comparison-worker.ts'], outfile: join(dir,'comparison-worker.cjs') })
  const workerTest=join(dir,'comparison-pool.test.cjs')
  await build({ ...bundleOptions, entryPoints: ['packages/core/test/comparison-pool.test.ts'], outfile: workerTest })
  const result = spawnSync(electron, ['--test', outfile,workerTest], {
    stdio: 'inherit',
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', WCR_WORKER_TEST_DIR:dir },
    timeout: 60000,
  })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error('Compiled Electron comparison regression test failed')
} finally {
  await rm(dir, { recursive: true, force: true })
}
