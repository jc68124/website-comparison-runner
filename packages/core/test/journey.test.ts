import {test} from 'node:test'
import assert from 'node:assert/strict'
import {validateJourney} from '../src/index'
test('validates declarative steps',()=>assert.deepEqual(validateJourney([{action:'click',selector:'#next'}]),[{action:'click',selector:'#next'}]))
test('rejects arbitrary execution and unrestricted secrets',()=>{assert.throws(()=>validateJourney([{action:'evaluate',selector:'body',value:'alert(1)'}]));assert.throws(()=>validateJourney([{action:'fillSecret',selector:'input',env:'PATH'}]))})
