import {test} from 'node:test'
import assert from 'node:assert/strict'
import {validateRules} from '../src/index'
test('validates exclusion rules',()=>assert.deepEqual(validateRules({maskSelectors:['.clock'],ignoreAttributes:['id']}),{maskSelectors:['.clock'],ignoreAttributes:['id'],readySelector:undefined}))
test('rejects invalid exclusion lists',()=>assert.throws(()=>validateRules({maskSelectors:'*',ignoreAttributes:[]})))
