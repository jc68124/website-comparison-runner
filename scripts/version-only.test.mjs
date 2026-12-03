import {test} from 'node:test'
import assert from 'node:assert/strict'
import {isVersionOnly} from './version-only.mjs'
const before={name:'website-comparison-runner',version:'0.1.0',dependencies:{playwright:'1.56.1'},scripts:{build:'build'}}
const after={...before,version:'0.2.0'}
const changes=[{status:'M',path:'package.json'},{status:'M',path:'CHANGELOG.md'},{status:'D',path:'.changeset/new-feature.md'}]
const check=(list=changes,pkg=after,notes='## 0.2.0',read=()=>'---\n"website-comparison-runner": minor\n---\nNew feature')=>isVersionOnly(list,before,pkg,notes,read)
test('accepts a version bump and consumed changeset',()=>assert.equal(check(),true))
test('rejects source, lockfile and workflow modifications',()=>{for(const path of ['src/main/index.ts','pnpm-lock.yaml','.github/workflows/ci.yml','.changeset/config.json'])assert.equal(check([...changes,{status:'M',path}]),false)})
test('rejects dependency and script changes',()=>{assert.equal(check(changes,{...after,dependencies:{playwright:'1.57.0'}}),false);assert.equal(check(changes,{...after,scripts:{build:'other'}}),false)})
test('requires an increased stable version and matching changelog',()=>{for(const version of ['0.1.0','0.0.9','0.2.0-beta.1'])assert.equal(check(changes,{...after,version}),false);assert.equal(check(changes,after,'## 0.1.0'),false)})
test('does not allow changeset additions or deletion of documentation',()=>{assert.equal(check([...changes,{status:'A',path:'.changeset/other.md'}]),false);assert.equal(check([...changes,{status:'D',path:'.changeset/README.md'}]),false);assert.equal(check(changes,after,'## 0.2.0',()=> '# not a changeset'),false)})
