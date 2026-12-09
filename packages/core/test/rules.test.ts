import {test} from 'node:test'
import assert from 'node:assert/strict'
import {validateRules} from '../src/index'
test('validates exclusion rules',()=>assert.deepEqual(validateRules({maskSelectors:['.clock'],ignoreAttributes:['id']}),{maskSelectors:['.clock'],ignoreAttributes:['id'],readySelector:undefined}))
test('rejects invalid exclusion lists',()=>assert.throws(()=>validateRules({maskSelectors:'*',ignoreAttributes:[]})))

test('validates optional DOM text mode without changing legacy rules',()=>{
 for(const textMode of ['exact','ignore-whitespace','ignore-text'])assert.equal(validateRules({maskSelectors:[],ignoreAttributes:[],textMode})?.textMode,textMode)
 assert.throws(()=>validateRules({maskSelectors:[],ignoreAttributes:[],textMode:'invalid'}),/Invalid DOM text/)
 assert.equal(validateRules({maskSelectors:[],ignoreAttributes:[]})?.textMode,undefined)
})
