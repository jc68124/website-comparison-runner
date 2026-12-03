import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {HistoryStore} from '../../../src/main/history-store'
import {summarizeHistory,summaryResult,type HistoryRecord} from '../src/history'
import {defaultProfile} from '../src/profiles'
function record():HistoryRecord{return {schema:1,kind:'collection',name:'Regression',createdAt:100,applicationVersion:'test',approved:[],profile:structuredClone(defaultProfile),state:{id:randomUUID(),status:'running',total:1,completed:0,results:[]}}}
test('history persists after store recreation, recovers unfinished runs and protects IDs',async()=>{const dir=await mkdtemp(join(tmpdir(),'wcr-history-'));try{const first=new HistoryStore(dir),r=record();await first.save(r);r.profile!.name='Changed';const second=new HistoryStore(dir);assert.equal((await second.load(r.state.id)).profile?.name,defaultProfile.name);await second.recover();assert.equal((await second.load(r.state.id)).state.status,'cancelled');assert.equal((await second.list()).length,1);await assert.rejects(second.load('../other'));await second.remove(r.state.id);assert.equal((await second.list()).length,0)}finally{await rm(dir,{recursive:true,force:true})}})
test('history writes preserve summaries and approval changes',async()=>{const dir=await mkdtemp(join(tmpdir(),'wcr-history-'));try{const store=new HistoryStore(dir),r=record();r.state.status='completed';r.state.completed=1;r.state.results=[summaryResult({label:'https://a.test',target:'https://b.test',referenceId:'a',targetId:'b',comparison:{referenceId:'a',targetId:'b',visual:{changedPixels:1,totalPixels:1,ratio:1,width:1,height:1,diff:'large image',mask:'large mask',dimensionsChanged:false},dom:[],warnings:[]}})];await store.save(r);assert.equal((await store.load(r.state.id)).state.results[0].comparison?.visual.diff,'');assert.deepEqual(await store.approve(r.state.id,['a:b','not-allowed','a:b']),['a:b']);const list=await store.list();assert.equal(list[0].approved,1);assert.equal(list[0].changed,1);assert.ok(summarizeHistory(r).searchText.includes('https://a.test'))}finally{await rm(dir,{recursive:true,force:true})}})
