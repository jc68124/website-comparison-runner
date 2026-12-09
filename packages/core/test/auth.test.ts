import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {validateAuthConfig,parseSession,assertAuthScope,assignedAuth,resolveAuth,type AuthConfig} from '../src/auth'
import {defaultProfile,planProfile} from '../src/profiles'
import {verifyReference,planRerun} from '../src/rerun'
import {convertToPairedUrls,convertToSharedPaths,parseCollections,serializeCollections} from '../src/collection-config'
import {filterReview,reviewItems} from '../src/review'
import {buildReport} from '../src/report'
import type {HistoryRecord} from '../src/history'
import type {Profile,CaseResult} from '../src/profiles'
import {AuthStore,type SecretCodec} from '../../../src/main/auth-store'
import type {CaptureManifest} from '../src/index'
const origin='https://dev.example.test',other='https://uat.example.test'
const config:AuthConfig={name:'Test session',origins:[origin],loginUrl:origin+'/login',verifyUrl:origin+'/account',expectedUrl:origin+'/account',selector:'#signed-in'}
const cookie={name:'fixture',value:'dummy-session-value',domain:'dev.example.test',path:'/',expires:-1,httpOnly:true,secure:true,sameSite:'Lax'}
const id='11111111-1111-4111-8111-111111111111',id2='22222222-2222-4222-8222-222222222222'
test('authentication scope and verification settings are explicit',()=>{
 assert.equal(validateAuthConfig(config).origins[0],origin)
 assert.throws(()=>validateAuthConfig({...config,origins:[origin+'/account']}),/origins/)
 assert.throws(()=>validateAuthConfig({...config,verifyUrl:other}),/allowed origin/)
 assert.throws(()=>validateAuthConfig({...config,selector:''}),/signed in/)
 assert.throws(()=>assertAuthScope(config,other+'/account'),/outside/)
 assert.throws(()=>resolveAuth(undefined,id,origin),/desktop/)
})
test('cookie imports preserve security properties and reject foreign domains',()=>{
 const state=parseSession([cookie],config)
 assert.deepEqual(state.cookies[0],cookie)
 assert.throws(()=>parseSession([{...cookie,domain:'example.test'}],config),/explicitly allowed/)
 assert.throws(()=>parseSession([{...cookie,expires:1}],config),/No usable/)
 assert.throws(()=>parseSession({cookies:[],origins:[{origin:other,localStorage:[{name:'token',value:'dummy'}]}]},config),/not allowed/)
 assert.equal(parseSession([cookie,{...cookie,domain:'login.example.test'}],config,true).cookies.length,1)
 assert.equal(parseSession([{...cookie,expires:undefined,expirationDate:Date.now()/1000+100,sameSite:'no_restriction'}],config).cookies[0].sameSite,'None')
})
test('collection defaults and exact URL overrides survive browser matrices',()=>{
 const a={reference:id,target:id2,overrides:[{side:'target' as const,url:other+'/public',profileId:null}]}
 assert.equal(assignedAuth(a,'target',other+'/public'),undefined)
 const p={...defaultProfile,mode:'urls' as const,groups:[{reference:origin+'/account',targets:[other+'/account',other+'/public']}],authentication:a,browserPairs:[{reference:'chromium' as const,target:'firefox' as const},{reference:'firefox' as const,target:'chromium' as const}]}
 const cases=planProfile(p)
 assert.equal(cases.length,2)
 for(const c of cases){assert.equal(c.reference.authProfileId,id);assert.equal(c.targets[0].authProfileId,id2);assert.equal(c.targets[1].authProfileId,undefined)}
 const request=cases[0].reference
 const manifest:CaptureManifest={domCaptureVersion:2,id:'snapshot',requestedUrl:request.url,finalUrl:request.url,capturedAt:'',browser:request.browser,browserVersion:'test',viewport:request.viewport,fullPage:request.fullPage,rules:request.rules,authentication:{id,revision:1}}
 assert.doesNotThrow(()=>verifyReference(manifest,request))
 assert.throws(()=>verifyReference({...manifest,authentication:{id:id2,revision:1}},request),/no longer matches/)
})
test('vault encrypts session data, returns only metadata and invalidates scope changes',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'wcr-auth-')),key=randomBytes(32)
 let available=true
 const codec:SecretCodec={available:()=>available,encrypt(value){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv),body=Buffer.concat([c.update(value,'utf8'),c.final()]);return Buffer.concat([iv,c.getAuthTag(),body])},decrypt(value){const d=createDecipheriv('aes-256-gcm',key,value.subarray(0,12));d.setAuthTag(value.subarray(12,28));return Buffer.concat([d.update(value.subarray(28)),d.final()]).toString('utf8')}}
 try{const store=new AuthStore(dir,codec),p=await store.save(undefined,config)
  available=false;await assert.rejects(store.replace(p.id,[cookie]),/encryption/);available=true
  const saved=await store.replace(p.id,[cookie]);assert.equal(saved.hasSession,true);assert.equal(saved.revision,2)
  const bytes=await readFile(join(dir,p.id+'.json'),'utf8');assert.ok(!bytes.includes(cookie.value));assert.ok(!JSON.stringify(await store.list()).includes(cookie.value))
  assert.deepEqual((await new AuthStore(dir,codec).load(p.id)).state.cookies[0],cookie)
  available=false;await assert.rejects(store.load(p.id),/No accessible/);available=true
  await store.checked(p.id,saved.revision,true);assert.equal((await store.get(p.id)).verified,true)
  const changed=await store.save(p.id,{...config,origins:[origin,other]});assert.equal(changed.hasSession,false);assert.equal(changed.verified,undefined);await assert.rejects(store.load(p.id),/No accessible/)
  await store.remove(p.id);assert.deepEqual(await store.list(),[])
 }finally{await rm(dir,{recursive:true,force:true})}
})

test('IndexedDB-only state is preserved without requiring cookies or local storage',()=>{
 const indexedDB=[{name:'fixture',version:1,stores:[]}]
 const state=parseSession({cookies:[],origins:[{origin,localStorage:[],indexedDB}]},config)
 assert.deepEqual(state.origins[0].indexedDB,indexedDB)
 assert.deepEqual(parseSession(JSON.stringify(state),config),state)
 assert.throws(()=>parseSession({cookies:[],origins:[{origin,localStorage:[],indexedDB:[]}]},config),/No usable/)
 assert.throws(()=>parseSession({cookies:[],origins:[{origin,localStorage:[],indexedDB:{}}]},config),/Invalid origin storage/)
})

test('per-page choices expand independently, preserve matrix counts and bypass saved sessions for anonymous variants',()=>{
 const p:Profile={...defaultProfile,reference:origin,targets:[other],paths:['/public','/account','/contact'],authentication:{reference:id,target:id2,pageModes:[{url:origin+'/public',mode:'anonymous'},{url:origin+'/account',mode:'authenticated'},{url:origin+'/contact',mode:'both'}]},browserPairs:[{reference:'chromium',target:'firefox'},{reference:'firefox',target:'chromium'}]}
 const cases=planProfile(p)
 assert.equal(cases.length,8)
 assert.equal(cases.filter(c=>c.authMode==='anonymous').length,4)
 assert.equal(cases.filter(c=>c.authMode==='authenticated').length,4)
 for(const c of cases){assert.equal(c.reference.authProfileId,c.authMode==='authenticated'?id:undefined);assert.equal(c.targets[0].authProfileId,c.authMode==='authenticated'?id2:undefined)}
 const config=parseCollections(serializeCollections([p],true))[0]
 assert.deepEqual(planProfile(config),cases)
 const paired=convertToPairedUrls(p)
 assert.equal(paired.groups?.length,3)
 assert.deepEqual(convertToSharedPaths(paired).paths,p.paths)
 assert.deepEqual(planProfile(convertToSharedPaths(paired)),cases)
 assert.throws(()=>planProfile({...p,authentication:{pageModes:[{url:origin+'/account',mode:'both'}]}}),/With auth requires/)
 assert.throws(()=>planProfile({...p,authentication:{...p.authentication,pageModes:[{url:origin+'/account',mode:'both'},{url:origin+'/account',mode:'anonymous'}]}}),/Duplicate page/)
 const large:Profile={...p,paths:Array.from({length:200},(_,i)=>'/'+i),targets:Array.from({length:10},(_,i)=>'https://t'+i+'.test'),browserPairs:[{reference:'chromium',target:'chromium'},{reference:'chromium',target:'firefox'},{reference:'chromium',target:'webkit'}],authentication:{reference:id,pageModes:Array.from({length:200},(_,i)=>({url:origin+'/'+i,mode:'both'}))}}
 assert.throws(()=>planProfile(large),/10,000/)
})
test('reruns distinguish auth variants even when the same URL/browser has failed',()=>{
 const p:Profile={...defaultProfile,reference:origin,targets:[other],paths:['/account'],authentication:{reference:id,target:id2,pageModes:[{url:origin+'/account',mode:'both'}]}}
 const cases=planProfile(p),rows:CaseResult[]=cases.map(c=>({label:c.label,authMode:c.authMode,target:c.targets[0].url,referenceBrowser:c.reference.browser,targetBrowser:c.targets[0].browser,error:'fixture failure'}))
 const record:HistoryRecord={schema:1,kind:'collection',name:p.name,createdAt:1,applicationVersion:'test',profile:p,approved:[],state:{id:'source',status:'completed',total:2,completed:2,results:rows,tolerance:0}}
 const rerun=(index:number)=>planRerun(record,{sourceRunId:'source',indices:[index],reuseReference:false}).plan.cases[0]
 assert.equal(rerun(0).authMode,'authenticated');assert.equal(rerun(0).reference.authProfileId,id);assert.equal(rerun(0).targets[0].authProfileId,id2)
 assert.equal(rerun(1).authMode,'anonymous');assert.equal(rerun(1).reference.authProfileId,undefined);assert.equal(rerun(1).targets[0].authProfileId,undefined)
 const both=planRerun(record,{sourceRunId:'source',indices:[0,1],reuseReference:false}).plan
 assert.equal(both.cases.length,2)
 assert.deepEqual(filterReview(reviewItems(rows),'authenticated','original','','all').map(r=>r.index),[0])
 assert.deepEqual(filterReview(reviewItems(rows),'anonymous','original','','all').map(r=>r.index),[1])
 const html=buildReport(record.state)
 assert.ok(html.includes('With auth'));assert.ok(html.includes('Without auth'))
})
