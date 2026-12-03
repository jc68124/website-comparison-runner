import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compareDom } from '../src/dom'
import type { CaptureResult } from '../src/index'
function shot(host:string,text:string):CaptureResult{return {manifest:{id:host,requestedUrl:host,finalUrl:host,capturedAt:'',browserVersion:'1',viewport:{width:100,height:100},fullPage:false},screenshot:'',status:200,warnings:[],nodes:[{path:'a:nth-child(1)',tag:'a',text,attributes:{id:'link',href:host+'/about'},rect:{x:0,y:0,width:0,height:0},styles:{}}]}}
test('normalises environment origin',()=>assert.deepEqual(compareDom(shot('https://a.test','Link'),shot('https://b.test','Link')),[]))
test('reports text change',()=>assert.equal(compareDom(shot('https://a.test','Link'),shot('https://b.test','Next'))[0].field,'text'))
