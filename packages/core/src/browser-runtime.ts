import {browserLabels,validateBrowser,type BrowserId} from './browsers'
export async function launchBrowser(value:BrowserId='chromium',timeout=30000){
  const id=validateBrowser(value)
  const {chromium,firefox,webkit}=await import('playwright')
  try{
    if(id==='firefox')return await firefox.launch({headless:true,timeout})
    if(id==='webkit')return await webkit.launch({headless:true,timeout})
    return await chromium.launch({headless:true,timeout,...(id==='chrome'?{channel:'chrome'}:id==='edge'?{channel:'msedge'}:{})})
  }catch(error){
    if(error instanceof Error&&/Executable doesn't exist|distribution .*not found|browserType.launch:.*not found/i.test(error.message)){
      throw new Error(browserLabels[id]+' is unavailable. Download or repair it in Settings → Browsers, or install the system browser.')
    }
    throw error
  }
}
