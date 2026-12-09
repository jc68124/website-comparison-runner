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

test('complete capture compares every literal attribute, including long values and prototype names',()=>{
 const a=shot('https://a.test','Link'),b=shot('https://b.test','Link')
 a.manifest.domCaptureVersion=b.manifest.domCaptureVersion=2
 a.nodes[0].attributes=Object.fromEntries([['id','link'],['href','https://a.test/about'],['data-custom','x'.repeat(2500)+'a'],['aria-expanded','false'],['disabled',''],['constructor','old'],['__proto__','old']])
 b.nodes[0].attributes=Object.fromEntries([['id','link'],['href','https://b.test/about'],['data-custom','x'.repeat(2500)+'b'],['aria-expanded','true'],['readonly',''],['constructor','new'],['__proto__','new']])
 const changes=compareDom(a,b)
 assert.deepEqual(new Set(changes.map(d=>d.field)),new Set(['@href','@data-custom','@aria-expanded','@disabled','@readonly','@constructor','@__proto__']))
 assert.equal(changes.find(d=>d.field==='@data-custom')?.after,'x'.repeat(2500)+'b')
 assert.equal(changes.find(d=>d.field==='@disabled')?.before,'')
 assert.equal(changes.find(d=>d.field==='@disabled')?.after,undefined)
 assert.equal(changes.find(d=>d.field==='@readonly')?.before,undefined)
 assert.equal(changes.find(d=>d.field==='@readonly')?.after,'')
})
test('different DOM capture versions cannot silently compare incomplete snapshots',()=>{
 const a=shot('https://a.test','Link'),b=shot('https://b.test','Link')
 b.manifest.domCaptureVersion=2
 assert.throws(()=>compareDom(a,b),/Capture both pages again/)
})

test('text modes preserve raw evidence and all non-text differences',()=>{
 const a=shot('https://a.test','  Hello\n world '),b=shot('https://a.test','Hello world')
 a.manifest.domCaptureVersion=b.manifest.domCaptureVersion=2
 a.nodes[0].attributes.text='old';b.nodes[0].attributes.text='new'
 const compare=()=>compareDom(a,b)
 assert.deepEqual(compare().map(d=>d.field),['text','@text'])
 b.manifest.rules={maskSelectors:[],ignoreAttributes:[],textMode:'ignore-whitespace'}
 assert.deepEqual(compare().map(d=>d.field),['@text'])
 b.nodes[0].text='Hello there'
 const change=compare().find(d=>d.field==='text')
 assert.equal(change?.before,'  Hello\n world ')
 assert.equal(change?.after,'Hello there')
 b.nodes[0].text='Helloworld'
 assert.ok(compare().some(d=>d.field==='text'))
 b.manifest.rules.textMode='ignore-text'
 assert.deepEqual(compare().map(d=>d.field),['@text'])
 b.nodes[0].path='a:nth-child(2)'
 assert.deepEqual(compare().map(d=>d.field),['position','@text'])
 assert.equal(a.nodes[0].text,'  Hello\n world ')
})
