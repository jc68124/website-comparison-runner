import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaultProfile,planProfile,type Profile} from '../src/profiles'
import {normalizeCollection,parseCollections,serializeCollections,importCopies,convertToSharedPaths,convertToPairedUrls} from '../src/collection-config'
const id='11111111-1111-4111-8111-111111111111'
const paired:Profile={...defaultProfile,name:'Regression',mode:'urls',groups:[{reference:'https://a.test/a?x=1#top',targets:['https://b.test/a?x=1#top','https://c.test/a?x=1#top']},{reference:'https://a.test/b',targets:['https://c.test/b','https://b.test/b']}],parallelPages:6,browserPairs:[{reference:'chromium',target:'firefox'}],authentication:{reference:id,overrides:[{side:'reference',url:'https://a.test/b',profileId:null}]},rules:{maskSelectors:['.clock'],ignoreAttributes:[],textMode:'ignore-whitespace',steps:[{action:'fillSecret',selector:'#password',env:'WCR_SECRET_TEST'}]}}
const requests=(p:Profile)=>planProfile(p).flatMap(c=>c.targets.map(t=>JSON.stringify([c.reference,t]))).sort()
test('single CLI-compatible and array exports round-trip known configuration',()=>{
 const raw={...paired,cookies:[{value:'not-exported'}],storageState:{secret:'not-exported'}}
 const json=serializeCollections([raw],true)
 assert.ok(!json.includes('not-exported'))
 assert.deepEqual(parseCollections(json),[normalizeCollection(paired)])
 assert.deepEqual(parseCollections(serializeCollections([paired,defaultProfile])),[normalizeCollection(paired),normalizeCollection(defaultProfile)])
 assert.equal(parseCollections(json)[0].parallelPages,6)
})
test('import validates entire batch and never silently replaces saved names',()=>{
 assert.throws(()=>parseCollections(JSON.stringify([paired,{...paired,viewport:{width:1,height:2}}])),/Collection 2/)
 assert.throws(()=>parseCollections(JSON.stringify({...paired,parallelPages:0})),/Parallel pages/)
 assert.throws(()=>parseCollections('{'),/Invalid configuration JSON/)
 assert.deepEqual(importCopies([paired],[paired,{...paired,name:'regression'}]).map(p=>p.name),['Regression (2)','regression (3)'])
})
test('shared path conversion preserves requests, queries, fragments, browser and auth assignments',()=>{
 const converted=convertToSharedPaths(paired)
 assert.equal(converted.reference,'https://a.test')
 assert.deepEqual(converted.targets,['https://b.test','https://c.test'])
 assert.deepEqual(converted.paths,['/a?x=1#top','/b'])
 assert.deepEqual(requests(converted),requests(paired))
 assert.deepEqual(requests(convertToPairedUrls(converted)),requests(paired))
 assert.equal(converted.parallelPages,6)
})
test('conversion rejects mismatched paths, hosts or missing targets without mutation',()=>{
 for(const targets of [['https://b.test/other','https://c.test/b'],['https://b.test/b'],['https://b.test/b','https://d.test/b']]){
  const p={...paired,groups:[paired.groups![0],{reference:'https://a.test/b',targets}]}
  const before=structuredClone(p);assert.throws(()=>convertToSharedPaths(p),/cannot be converted/);assert.deepEqual(p,before)
 }
})
