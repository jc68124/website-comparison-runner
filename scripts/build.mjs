import { build } from 'esbuild'
await build({ entryPoints: { main: 'src/main/index.ts', preload: 'src/preload/index.ts' }, bundle: true, platform: 'node', target: 'node24', format: 'cjs', packages: 'external', outdir: 'out', outExtension: { '.js': '.cjs' }, sourcemap: true })
