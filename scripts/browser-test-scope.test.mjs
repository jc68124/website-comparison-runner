import {test} from 'node:test'
import assert from 'node:assert/strict'
import {browserScope,classify} from './browser-test-scope.mjs'
test('renderer and documentation changes use Chromium',()=>assert.equal(browserScope(['src/renderer/UrlPairs.tsx','src/renderer/styles.css','.changeset/fix.md','docs/history.md']),'chromium'))
test('runtime, packaging, tests and unknown paths require full coverage',()=>{
  for(const path of ['src/main/index.ts','src/preload/index.ts','packages/core/src/capture.ts','scripts/test-url-editor.ts','package.json','pnpm-lock.yaml','vite.config.ts','.github/workflows/ci.yml','.github/actions/setup-windows/action.yml','other'])assert.equal(browserScope(['src/renderer/main.tsx',path]),'full',path)
  assert.equal(browserScope([]),'full')
  assert.equal(classify('invalid'),'full')
})
