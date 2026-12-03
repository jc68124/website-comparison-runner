import {parentPort} from 'node:worker_threads'
import {compareCaptures} from '../../packages/core/src/visual'
import type {CaptureResult} from '../../packages/core/src/index'
if(!parentPort)throw new Error('Comparison worker requires a parent port')
const port=parentPort
port.on('message',(job:{reference:CaptureResult;target:CaptureResult;tolerance:number;includeImages:boolean})=>{
  try{port.postMessage({result:compareCaptures(job.reference,job.target,job.tolerance,job.includeImages)})}
  catch(error){port.postMessage({error:error instanceof Error?error.message:String(error)})}
})
