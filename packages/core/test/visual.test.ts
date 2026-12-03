import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PNG } from 'pngjs'
import { compareImages } from '../src/visual'
const image=(r:number,w=2)=>{const p=new PNG({width:w,height:2});for(let i=0;i<p.data.length;i+=4)p.data.set([r,0,0,255],i);return PNG.sync.write(p)}
test('identical images',()=>assert.equal(compareImages(image(0),image(0)).ratio,0))
test('different images',()=>assert.equal(compareImages(image(0),image(255),0).ratio,1))
test('dimension mismatch',()=>assert.equal(compareImages(image(0),image(0,3)).dimensionsChanged,true))
