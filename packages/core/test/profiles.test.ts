import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaultProfile,planProfile,isMatrixRun,resultBrowserLabel} from '../src/profiles'
test('builds reference against all targets',()=>{const plan=planProfile({...defaultProfile,paths:['/a','/b'],targets:['https://a.test','https://b.test']});assert.equal(plan.length,2);assert.equal(plan[0].targets.length,2);assert.equal(plan[1].targets[1].url,'https://b.test/b')})
test('rejects external path',()=>assert.throws(()=>planProfile({...defaultProfile,paths:['//other.test']})))

test('explicit groups preserve unrelated paths and multiple targets',()=>{
  const plan=planProfile({...defaultProfile,mode:'urls',groups:[{reference:'https://a.test/old?x=1',targets:['https://b.test/new','https://c.test/other']},{reference:'https://a.test/contact',targets:['https://b.test/help']}]})
  assert.equal(plan.length,2);assert.equal(plan[0].reference.url,'https://a.test/old?x=1');assert.deepEqual(plan[0].targets.map(t=>t.url),['https://b.test/new','https://c.test/other']);assert.equal(plan[1].targets[0].url,'https://b.test/help')
})
test('explicit URL groups reject invalid targets and duplicates',()=>{
  const profile={...defaultProfile,mode:'urls' as const}
  assert.throws(()=>planProfile({...profile,groups:[]}))
  assert.throws(()=>planProfile({...profile,groups:[{reference:'https://a.test',targets:['file:///tmp/test']}]}))
  assert.throws(()=>planProfile({...profile,groups:[{reference:'https://a.test',targets:['https://b.test','https://b.test/']}]}))
})

test('browser matrix reuses each reference browser across target browsers',()=>{
 const cases=planProfile({...defaultProfile,paths:['/a','/b'],targets:['https://a.test','https://b.test'],browserPairs:[{reference:'chromium',target:'firefox'},{reference:'chromium',target:'webkit'},{reference:'firefox',target:'firefox'}]})
 assert.equal(cases.length,4);assert.equal(cases[0].reference.browser,'chromium');assert.equal(cases[0].targets.length,4);assert.deepEqual(cases[0].targets.map(t=>t.browser),['firefox','firefox','webkit','webkit']);assert.equal(cases.reduce((n,c)=>n+c.targets.length,0),12)
})
test('browser matrix works with explicitly paired URLs',()=>{
 const cases=planProfile({...defaultProfile,mode:'urls',groups:[{reference:'https://a.test/old',targets:['https://b.test/new']}],browserPairs:[{reference:'chrome',target:'edge'}]})
 assert.equal(cases[0].reference.url,'https://a.test/old');assert.equal(cases[0].targets[0].url,'https://b.test/new');assert.equal(cases[0].targets[0].browser,'edge')
})
test('rejects empty and duplicate browser matrices',()=>{
 assert.throws(()=>planProfile({...defaultProfile,browserPairs:[]}))
 const pair={reference:'chromium',target:'chromium'} as const
 assert.throws(()=>planProfile({...defaultProfile,browserPairs:[pair,pair]}))
})

test('new collections use zero colour tolerance',()=>assert.equal(defaultProfile.tolerance,0))

test('ordinary run labels use a single browser and matrices retain explicit pairs',()=>{assert.equal(isMatrixRun({browserPairs:[{reference:'chrome',target:'chrome'}]}),false);assert.equal(isMatrixRun({browserMatrixEnabled:true,browserPairs:[{reference:'chrome',target:'chrome'}]}),true);assert.equal(resultBrowserLabel('chrome','chrome',false),'Google Chrome');assert.equal(resultBrowserLabel('chrome','chrome',true),'Google Chrome → Google Chrome');assert.equal(resultBrowserLabel('chrome','edge',false),'Google Chrome → Microsoft Edge')})

test('paired URL planning ignores empty rows and extra empty target inputs',()=>{const cases=planProfile({...defaultProfile,mode:'urls',groups:[{reference:' ',targets:['','  ']},{reference:' https://a.test/ ',targets:[' https://b.test/ ','']},{reference:'',targets:['']}]});assert.equal(cases.length,1);assert.equal(cases[0].targets.length,1);assert.equal(cases[0].reference.url,'https://a.test/')})
test('partial and invalid pairs retain their original row number in errors',()=>{const base={...defaultProfile,mode:'urls' as const};assert.throws(()=>planProfile({...base,groups:[{reference:'',targets:['']},{reference:'https://a.test',targets:['']}]}),/Row 2: Target 1/);assert.throws(()=>planProfile({...base,groups:[{reference:'',targets:['https://b.test']}]}),/Row 1: Reference/);assert.throws(()=>planProfile({...base,groups:[{reference:'bad',targets:['https://b.test']}]}),/Row 1: Reference: Enter a valid HTTP/);assert.throws(()=>planProfile({...base,groups:[{reference:'',targets:['']}]}),/at least one complete URL pair/)})
