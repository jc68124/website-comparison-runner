import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PNG } from 'pngjs'
import { compareImages } from '../src/visual'
const image=(r:number,w=2)=>{const p=new PNG({width:w,height:2});for(let i=0;i<p.data.length;i+=4)p.data.set([r,0,0,255],i);return PNG.sync.write(p)}
test('identical images',()=>assert.equal(compareImages(image(0),image(0)).ratio,0))
test('different images',()=>assert.equal(compareImages(image(0),image(255),0).ratio,1))
test('dimension mismatch',()=>assert.equal(compareImages(image(0),image(0,3)).dimensionsChanged,true))

test('highlight mask is transparent where pixels match',()=>{
  const same=compareImages(image(0),image(0))
  const mask=PNG.sync.read(Buffer.from(same.mask!,'base64'))
  assert.ok(mask.data.every(value=>value===0))
  const changed=compareImages(image(0),image(255),0)
  const overlay=PNG.sync.read(Buffer.from(changed.mask!,'base64'))
  assert.ok([3,7,11,15].every(i=>overlay.data[i]>0&&overlay.data[i]<255))
})
test('highlight mask includes pixels outside the smaller capture',()=>{
  const diff=compareImages(image(0),image(0,3))
  const mask=PNG.sync.read(Buffer.from(diff.mask!,'base64'))
  assert.equal(mask.width,3);assert.ok(mask.data[11]>0);assert.ok(mask.data[23]>0)
  assert.equal(mask.data[3],0)
})
