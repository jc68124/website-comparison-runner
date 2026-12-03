import { build } from 'esbuild'
import { bundleOptions } from './bundle-options.mjs'
await build({ ...bundleOptions, entryPoints: { main: 'src/main/index.ts', preload: 'src/preload/index.ts' }, outdir: 'out', outExtension: { '.js': '.cjs' } })

// Bundle the worker's PNG dependency so unpacked ASAR workers resolve no external packages.
await build({ ...bundleOptions, external: [], entryPoints: ['src/main/comparison-worker.ts'], outfile: 'out/comparison-worker.cjs' })
