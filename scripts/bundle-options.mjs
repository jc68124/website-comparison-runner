// Pixelmatch is ESM-only. Bundle it into our CommonJS output rather than
// relying on Electron's runtime require() interop. Keep browser and native
// Electron packages external so their own resource resolution works.
export const bundleOptions = {
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'cjs',
  external: ['electron', 'playwright', 'pngjs', 'electron-updater'],
  sourcemap: true,
}
