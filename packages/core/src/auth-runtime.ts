import type {Browser} from 'playwright'
import {launchBrowser} from './browser-runtime'
import type {BrowserId} from './browsers'
import type {AuthSession} from './auth'
export async function verifyAuthSession(session:AuthSession,engine:BrowserId):Promise<boolean>{
 let browser:Browser|undefined
 try{browser=await launchBrowser(engine);const context=await browser.newContext({storageState:session.state,acceptDownloads:false,serviceWorkers:'block'});const page=await context.newPage();const response=await page.goto(session.config.verifyUrl,{waitUntil:'domcontentloaded',timeout:30000})
  if(!response?.ok())return false
  await page.locator(session.config.selector).first().waitFor({state:'visible',timeout:10000})
  const actual=new URL(page.url()),expected=new URL(session.config.expectedUrl)
  return actual.origin===expected.origin&&actual.pathname===expected.pathname&&actual.search===expected.search
 }catch{return false}finally{await browser?.close().catch(()=>undefined)}
}
