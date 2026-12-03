import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaultProfile,planProfile} from '../src/profiles'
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
