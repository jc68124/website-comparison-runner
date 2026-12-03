import {test} from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {PNG} from 'pngjs'
import {ComparisonPool} from '../../../src/main/comparison-pool'
import {compareCaptures} from '../src/visual'
import type {CaptureResult} from '../src/index'
const directory=process.env.WCR_WORKER_TEST_DIR
function shot(id:string,r:number):CaptureResult{
  const p=new PNG({width:3,height:3});for(let i=0;i<p.data.length;i+=4)p.data.set([r,0,0,255],i)
  return {manifest:{id,requestedUrl:'https://example.com',finalUrl:'https://example.com',capturedAt:'2026-01-01',browserVersion:'test',viewport:{width:1440,height:900},fullPage:true},screenshot:PNG.sync.write(p).toString('base64'),nodes:[],status:200,warnings:[]}
}
test('bundled Electron comparison pool matches synchronous results and handles failures',{skip:!directory},async()=>{
  const pool=new ComparisonPool(2,join(directory!,'comparison-worker.cjs'))
  const a=shot('a',0),b=shot('b',255)
  try{
    const results=await Promise.all(Array.from({length:6},(_,i)=>pool.compare(a,b,0,i%2===0)))
    results.forEach((r,i)=>assert.deepEqual(r,compareCaptures(a,b,0,i%2===0)))
    await assert.rejects(pool.compare(a,b,-1))
    assert.deepEqual(await pool.compare(a,b,0),compareCaptures(a,b,0,false))
  }finally{await pool.close()}
  await assert.rejects(pool.compare(a,b,0))
})
test('closing pool settles outstanding jobs',{skip:!directory},async()=>{
  const pool=new ComparisonPool(1,join(directory!,'comparison-worker.cjs'))
  const a=shot('a',0),b=shot('b',255)
  const jobs=Promise.allSettled([pool.compare(a,b,0),pool.compare(a,b,0)])
  await pool.close()
  assert.ok((await jobs).every(r=>r.status==='rejected'))
})
