import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaultProfile,planProfile} from '../src/profiles'
test('builds reference against all targets',()=>{const plan=planProfile({...defaultProfile,paths:['/a','/b'],targets:['https://a.test','https://b.test']});assert.equal(plan.length,2);assert.equal(plan[0].targets.length,2);assert.equal(plan[1].targets[1].url,'https://b.test/b')})
test('rejects external path',()=>assert.throws(()=>planProfile({...defaultProfile,paths:['//other.test']})))
