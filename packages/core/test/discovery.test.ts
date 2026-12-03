import {test} from 'node:test'
import assert from 'node:assert/strict'
import {internalPath} from '../src/discovery'
test('normalises links and excludes external or unsafe routes',()=>{const base='https://a.test/';assert.equal(internalPath('/about#top',base),'/about');for(const value of ['https://b.test/','/logout','/a?q=1','/file.pdf'])assert.equal(internalPath(value,base),null)})
