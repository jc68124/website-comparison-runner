import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const require = createRequire(import.meta.url)
const cliManifest = require.resolve('@changesets/cli/package.json')
const cli = join(dirname(cliManifest), JSON.parse(await readFile(cliManifest, 'utf8')).bin.changeset)
const dir = await mkdtemp(join(tmpdir(), 'wcr-version-'))
try {
  await mkdir(join(dir, '.changeset'))
  await cp('package.json', join(dir, 'package.json'))
  await cp('pnpm-workspace.yaml', join(dir, 'pnpm-workspace.yaml'))
  await cp('.changeset/config.json', join(dir, '.changeset/config.json'))
  const before = JSON.parse(await readFile(join(dir,'package.json'),'utf8'))
  await writeFile(join(dir, 'CHANGELOG.md'), '# '+before.name+'\n')
  await writeFile(join(dir, '.changeset', 'smoke.md'), '---\n"'+before.name+'": patch\n---\n\nVersion smoke test.\n')
  const git = spawnSync('git', ['init', '-b', 'master'], { cwd: dir, stdio: 'inherit' })
  if (git.error || git.status !== 0) throw git.error ?? new Error('Cannot initialize versioning fixture')
  const version = spawnSync(process.execPath, [resolve(cli), 'version'], { cwd: dir, stdio: 'inherit' })
  if (version.error || version.status !== 0) throw version.error ?? new Error('Changesets versioning failed')
  const [major, minor, patch] = before.version.split('.').map(Number)
  const expected = [major, minor, patch+1].join('.')
  const after = JSON.parse(await readFile(join(dir,'package.json'),'utf8'))
  assert.equal(after.version, expected)
  assert.equal(after.private, true)
  assert.ok((await readFile(join(dir,'CHANGELOG.md'),'utf8')).includes('## '+expected))
  console.log('Changesets desktop versioning smoke test passed')
} finally { await rm(dir, { recursive: true, force: true }) }
