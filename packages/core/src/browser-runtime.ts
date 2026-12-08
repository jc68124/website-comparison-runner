import type {Browser,BrowserServer} from 'playwright'
import {browserLabels,validateBrowser,type BrowserId} from './browsers'
async function browserType(id:BrowserId){
 const {chromium,firefox,webkit}=await import('playwright')
 return id==='firefox'?firefox:id==='webkit'?webkit:chromium
}
function channel(id:BrowserId){return id==='chrome'?{channel:'chrome'}:id==='edge'?{channel:'msedge'}:{}}
function launchError(id:BrowserId,error:unknown):never{
 if(error instanceof Error&&/Executable doesn't exist|distribution .*not found|browserType.launch:.*not found/i.test(error.message))throw new Error(browserLabels[id]+' is unavailable. Download or repair it in Settings → Browsers, or install the system browser.')
 throw error
}
export async function launchBrowser(value:BrowserId='chromium',timeout=30000,headless=true){
 const id=validateBrowser(value),type=await browserType(id)
 try{return await type.launch({headless,timeout,...channel(id)})}catch(error){launchError(id,error)}
}
export interface CaptureServer {server:BrowserServer;connect:()=>Promise<Browser>}
// The pool owns this server (and only this server). Unlike Browser.close(),
// BrowserServer.kill() terminates the spawned process rather than waiting for
// pages and contexts to shut down. Bind only to loopback with a random endpoint.
export async function launchCaptureServer(value:BrowserId='chromium'):Promise<CaptureServer>{
 const id=validateBrowser(value),type=await browserType(id)
 try{
  const server=await type.launchServer({headless:true,timeout:15000,host:'127.0.0.1',port:0,...channel(id)})
  return {server,connect:()=>type.connect(server.wsEndpoint(),{timeout:10000})}
 }catch(error){launchError(id,error)}
}
