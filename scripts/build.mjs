import { build } from 'esbuild'
import { bundleOptions } from './bundle-options.mjs'
await build({ ...bundleOptions, entryPoints: { main: 'src/main/index.ts', preload: 'src/preload/index.ts' }, outdir: 'out', outExtension: { '.js': '.cjs' } })
