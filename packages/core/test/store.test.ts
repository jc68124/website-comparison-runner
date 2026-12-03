import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {CaptureStore} from '../../../src/main/capture-store'
import type {CaptureResult} from '../src/index'
test('persists and reloads snapshot; rejects traversal',async()=>{const root=await mkdtemp(join(tmpdir(),'wcr-'));try{const store=new CaptureStore(root);const shot:CaptureResult={manifest:{id:randomUUID(),requestedUrl:'https://example.com',finalUrl:'https://example.com',capturedAt:new Date().toISOString(),browserVersion:'test',viewport:{width:1440,height:900},fullPage:false},screenshot:'',nodes:[],warnings:[],status:200};await store.save(shot);assert.deepEqual(await store.load(shot.manifest.id),shot);assert.equal((await store.list()).length,1);await assert.rejects(store.load('../secret'));}finally{await rm(root,{recursive:true,force:true})}})
