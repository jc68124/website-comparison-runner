import {test} from 'node:test'
import assert from 'node:assert/strict'
import {validateBrowser,managedBrowser} from '../src/browsers'
test('only known browser IDs are accepted',()=>{assert.equal(validateBrowser('edge'),'edge');for(const value of ['msedge','../chromium','--help',null,{}])assert.throws(()=>validateBrowser(value))})
test('system browsers cannot be installed or removed by managed operations',()=>{assert.equal(managedBrowser('firefox'),'firefox');assert.throws(()=>managedBrowser('chrome'));assert.throws(()=>managedBrowser('edge'))})
