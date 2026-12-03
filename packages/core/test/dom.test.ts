import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compareDom } from '../src/dom'
import type { CaptureResult } from '../src/index'
function shot(host:string,text:string):CaptureResult{return {manifest:{id:host,requestedUrl:host,finalUrl:host,capturedAt:'',browserVersion:'1',viewport:{width:100,height:100},fullPage:false},screenshot:'',status:200,warnings:[],nodes:[{path:'a:nth-child(1)',tag:'a',text,attributes:{id:'link',href:host+'/about'},rect:{x:0,y:0,width:0,height:0},styles:{}}]}}
test('normalises environment origin',()=>assert.deepEqual(compareDom(shot('https://a.test','Link'),shot('https://b.test','Link')),[]))
test('reports text change',()=>assert.equal(compareDom(shot('https://a.test','Link'),shot('https://b.test','Next'))[0].field,'text'))

test('moved element retains both captured paths',()=>{
  const a=shot('https://a.test','Link'),b=shot('https://b.test','Next')
  b.nodes[0].path='div:nth-child(2) > a:nth-child(1)'
  const changes=compareDom(a,b)
  assert.ok(changes.some(d=>d.field==='position'&&d.referencePath===a.nodes[0].path&&d.targetPath===b.nodes[0].path))
  assert.ok(changes.every(d=>d.referencePath===a.nodes[0].path&&d.targetPath===b.nodes[0].path))
})
test('added and removed elements retain only their own path',()=>{
  const a=shot('https://a.test','Link'),b=shot('https://b.test','Next')
  b.nodes[0].path='p:nth-child(2)';b.nodes[0].attributes.id='other'
  const changes=compareDom(a,b)
  assert.equal(changes[0].referencePath,a.nodes[0].path);assert.equal(changes[0].targetPath,undefined)
  assert.equal(changes[1].targetPath,b.nodes[0].path);assert.equal(changes[1].referencePath,undefined)
})
