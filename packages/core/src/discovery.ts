import type {BrowserId} from './browsers'
import {launchBrowser} from './browser-runtime'
import {validateCaptureRequest} from './index'
export function internalPath(raw:string,base:string):string|null{
  try{const url=new URL(raw,base),origin=new URL(base).origin;if(url.origin!==origin||url.username||url.password||!['http:','https:'].includes(url.protocol)||url.search||/\.(?:pdf|zip|png|jpe?g|svg|mp4|exe|docx?)$/i.test(url.pathname)||/(?:^|\/)(?:logout|log-out|signout|sign-out|delete|remove|unsubscribe|checkout|purchase|reset|activate|admin)(?:\/|$)/i.test(url.pathname))return null;return url.pathname}catch{return null}
}
export async function discoverPaths(url:string,limit:number,browserId?:BrowserId):Promise<string[]>{
  const request=validateCaptureRequest({url,viewport:{width:1280,height:800},fullPage:false,browser:browserId})
  if(!Number.isInteger(limit)||limit<1||limit>100)throw new Error('Discovery limit must be 1–100')
  const root=new URL(request.url),origin=root.origin
  const browser = await launchBrowser(request.browser)
  const paths=new Set<string>(),queue=[root.pathname],seen=new Set<string>()
  const deadline=Date.now()+90000
  try{
    const context=await browser.newContext({acceptDownloads:false,serviceWorkers:'block'})
    await context.route('**/*',async route=>{const request=route.request();if(request.isNavigationRequest()&&new URL(request.url()).origin!==origin)await route.abort();else if(!['GET','HEAD','OPTIONS'].includes(request.method()))await route.abort();else await route.continue()})
    const page=await context.newPage()
    while(queue.length&&seen.size<limit&&Date.now()<deadline){
      const path=queue.shift()!
      if(seen.has(path))continue
      seen.add(path)
      try{const response=await page.goto(new URL(path,origin).href,{waitUntil:'domcontentloaded',timeout:Math.min(10000,Math.max(1,deadline-Date.now()))});if(!response||response.status()>=400||new URL(page.url()).origin!==origin)continue
        const final=internalPath(page.url(),origin);if(final)paths.add(final)
        const links=await page.locator('a[href]').evaluateAll(nodes=>nodes.slice(0,1000).map(n=>(n as HTMLAnchorElement).href))
        for(const href of links){const next=internalPath(href,origin);if(next&&!seen.has(next)&&!queue.includes(next)&&queue.length<limit)queue.push(next)}
      }catch{/* inaccessible page */}
    }
    return [...paths].sort()
  }finally{await browser.close()}
}
