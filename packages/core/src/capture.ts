import {resolveAuth,type AuthResolver} from './auth'
import type {Browser,BrowserContext} from 'playwright'
import {describeNavigation,type DocumentResponse} from './navigation'
import {launchBrowser} from './browser-runtime'
import { executeJourney } from './journey'
import { randomUUID } from 'node:crypto'
import { validateCaptureRequest, type CaptureResult, type CaptureRequest } from './index'
export async function capturePage(input: CaptureRequest, signal?: AbortSignal,auth?:AuthResolver): Promise<CaptureResult> {
  const request=validateCaptureRequest(input)
  signal?.throwIfAborted()
  const browser=await launchBrowser(request.browser)
  try{return await captureInBrowser(request,browser,signal,auth)}finally{await browser.close().catch(()=>undefined)}
}
// Each capture gets a fresh non-persistent context, even when sharing a browser.
export async function captureInBrowser(input:CaptureRequest,browser:Browser,signal?:AbortSignal,auth?:AuthResolver):Promise<CaptureResult>{
  const request=validateCaptureRequest(input)
  const session=resolveAuth(auth,request.authProfileId,request.url)
  let context:BrowserContext|undefined
  const documents:DocumentResponse[]=[]
  let closing:Promise<void>|undefined
  const closeContext=()=>context?(closing??=context.close().catch(()=>undefined)):Promise.resolve()
  const abort=()=>{void closeContext()}
  signal?.addEventListener('abort',abort,{once:true})
  try {
    signal?.throwIfAborted()
    context = await browser.newContext({ viewport: request.viewport, deviceScaleFactor: 1, reducedMotion: 'reduce', acceptDownloads: false, serviceWorkers: 'block',...(session?{storageState:session.state}:{}) })
    signal?.throwIfAborted()
    const page = await context.newPage()
    page.setDefaultTimeout(15000)
    const warnings: string[] = []
    // Observe only main-frame document navigation, not images, scripts, APIs or iframes.
    page.on('response',response=>{const req=response.request();if(!req.isNavigationRequest())return;try{if(req.frame()!==page.mainFrame())return}catch{return}
      const previous=req.redirectedFrom()
      if(previous){const preceding=[...documents].reverse().find(r=>r.url===previous.url()&&r.redirectTo===undefined&&r.status>=300&&r.status<400);if(preceding)preceding.redirectTo=req.url()}
      documents.push({url:response.url(),status:response.status()})
    })
    const warn = (s:string) => { if (!session&&warnings.length < 100) warnings.push(s.slice(0, 500)) }
    page.on('pageerror', error => warn(error.message))
    page.on('console', msg => { if (msg.type() === 'error') warn(msg.text()) })
    page.on('requestfailed', req => warn('Request failed: '+new URL(req.url()).origin))
    const response = await page.goto(request.url, { waitUntil: 'load', timeout: 30000 })
    if (!response) throw new Error('Navigation failed: no HTTP response for '+request.url)
    await page.evaluate(async () => { await Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 5000))]) })
    if(request.rules?.steps) await executeJourney(page,request.rules.steps,signal)
    if(request.rules?.readySelector)await page.locator(request.rules.readySelector).first().waitFor({state:'visible',timeout:15000})
    await page.addStyleTag({content:'*, *::before, *::after { animation-duration: 0s !important; transition-duration: 0s !important; caret-color: transparent !important; }'})
    const dimensions = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight }))
    if (request.fullPage && (dimensions.width > 16000 || dimensions.height > 16000 || dimensions.width * dimensions.height > 32000000)) throw new Error('Full-page image is too large; use viewport capture')
    const nodes = await page.evaluate(({rules,fullPage}) => Array.from(document.body.querySelectorAll('*')).filter(el => !['SCRIPT','STYLE','NOSCRIPT','TEMPLATE'].includes(el.tagName) && !rules?.maskSelectors.some(selector=>el.closest(selector))).slice(0,10000).map(el => {
      const parts:string[] = []; let node:Element|null = el
      while (node && node !== document.body) { const parent:Element|null = node.parentElement; parts.unshift(node.tagName.toLowerCase()+':nth-child('+(parent ? Array.from(parent.children).indexOf(node)+1 : 1)+')'); node = parent }
      const rect = el.getBoundingClientRect(); const style = getComputedStyle(el)
      return { path: parts.join(' > '), tag: el.tagName.toLowerCase(), text: Array.from(el.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent??'').join(' ').replace(/\s+/g,' ').trim().slice(0,2000), attributes: Object.fromEntries(Array.from(el.attributes).filter(a=>['id','class','role','href','src','type','name','required','disabled','aria-label','aria-hidden','alt','title'].includes(a.name)&&!rules?.ignoreAttributes.includes(a.name)).map(a=>[a.name,a.value.slice(0,2000)])), rect:{x:rect.x+(fullPage?window.scrollX:0),y:rect.y+(fullPage?window.scrollY:0),width:rect.width,height:rect.height}, styles: Object.fromEntries(['color','background-color','font-size','font-family','display','visibility','padding','margin','border'].map(k=>[k,style.getPropertyValue(k)])) }
    }),{rules:request.rules,fullPage:request.fullPage})
    const screenshot = await page.screenshot({ fullPage: request.fullPage, animations:'disabled', caret:'hide', mask:request.rules?.maskSelectors.map(s=>page.locator(s)), timeout:30000 })
    signal?.throwIfAborted()
    const finalUrl=page.url()
    const finalStatus=documents.at(-1)?.status??response.status()
    if(session&&(finalStatus===401||finalStatus===403||!session.config.origins.includes(new URL(finalUrl).origin)))throw new Error('Authenticated capture failed: access denied or redirected outside allowed origins. Refresh the session.')
    const navigationIssues=describeNavigation(request.url,finalUrl,documents.length?documents:[{url:response.url(),status:response.status()}],!!request.rules?.steps?.length)
    return { manifest:{id:randomUUID(), requestedUrl:request.url,finalUrl,...(session?{authentication:session.use}:{}),httpStatus:finalStatus,navigationIssues,capturedAt:new Date().toISOString(),browser:request.browser??'chromium',browserVersion:browser.version(),viewport:request.viewport,fullPage:request.fullPage,rules:request.rules}, screenshot:screenshot.toString('base64'),nodes,status:finalStatus,warnings }
  } catch(error){
    if(signal?.aborted)throw error
    if(session)throw new Error('Authenticated capture failed. Check the session, page access and readiness settings.')
    const notes=describeNavigation(request.url,documents.at(-1)?.url??request.url,documents,!!request.rules?.steps?.length)
    if(notes.length)throw new Error((error instanceof Error?error.message:String(error))+' · '+notes.map(issue=>issue.message).join('; '))
    throw error
  } finally { signal?.removeEventListener('abort',abort); await closeContext() }
}
