import {safeStorage} from 'electron'
import type {Browser,BrowserContext} from 'playwright'
import {launchBrowser} from '../../packages/core/src/browser-runtime'
import {validateBrowser,type BrowserId} from '../../packages/core/src/browsers'
import {assertAuthScope,authId,type AuthSession,type AuthResolver,type AuthLoginRequest} from '../../packages/core/src/auth'
import type {CaptureRequest} from '../../packages/core/src/index'
import {AuthStore} from './auth-store'
export class AuthManager{
 readonly store:AuthStore
 private login?:{id:string;browser:Browser;context:BrowserContext}
 private opening=false
 constructor(root:string){this.store=new AuthStore(root,{available:()=>safeStorage.isEncryptionAvailable()&&(process.platform!=='linux'||safeStorage.getSelectedStorageBackend()!=='basic_text'),encrypt:value=>safeStorage.encryptString(value),decrypt:value=>safeStorage.decryptString(value)})}
 get active(){return this.opening||!!this.login}
 async begin(input:AuthLoginRequest){
  if(this.active)throw new Error('An interactive sign-in is already open')
  if(!safeStorage.isEncryptionAvailable()||(process.platform==='linux'&&safeStorage.getSelectedStorageBackend()==='basic_text'))throw new Error('OS-backed encryption is unavailable')
  const id=authId(input?.id),engine=validateBrowser(input?.browser)
  if(engine==='chromium')throw new Error('Interactive login requires installed Chrome, Edge, Firefox or WebKit; the managed Chromium shell is headless only.')
  this.opening=true
  let browser:Browser|undefined
  try{const config=await this.store.get(id);browser=await launchBrowser(engine,30000,false);const context=await browser.newContext({acceptDownloads:false});const page=await context.newPage();this.login={id,browser,context};browser.on('disconnected',()=>{if(this.login?.browser===browser)this.login=undefined})
    // Redirects to identity providers are permitted during this explicit sign-in.
    await page.goto(config.loginUrl,{waitUntil:'domcontentloaded',timeout:30000}).catch(()=>undefined)
    if(!browser.isConnected())throw new Error('Sign-in browser closed')
  }catch{this.login=undefined;await browser?.close().catch(()=>undefined);throw new Error('Could not open the sign-in browser. Check the selected browser and try again.')}finally{this.opening=false}
 }
 async finish(){const login=this.login;if(!login)throw new Error('No sign-in browser is open')
  try{const state=await login.context.storageState({indexedDB:true});return await this.store.replace(login.id,state,true)}catch{throw new Error('Could not save a usable session. Complete sign-in and check allowed origins.')}finally{await this.cancel()}
 }
 async cancel(){const login=this.login;this.login=undefined;await login?.browser.close().catch(()=>undefined)}
 private async verify(session:AuthSession,engine:BrowserId){
  let browser:Browser|undefined
  try{browser=await launchBrowser(engine);const context=await browser.newContext({storageState:session.state,acceptDownloads:false,serviceWorkers:'block'});const page=await context.newPage();const response=await page.goto(session.config.verifyUrl,{waitUntil:'domcontentloaded',timeout:30000})
    if(!response?.ok())throw new Error('HTTP response unsuccessful')
    await page.locator(session.config.selector).first().waitFor({state:'visible',timeout:10000})
    const actual=new URL(page.url()),expected=new URL(session.config.expectedUrl)
    if(actual.origin!==expected.origin||actual.pathname!==expected.pathname||actual.search!==expected.search)throw new Error('Unexpected signed-in destination')
    return true
  }catch{return false}finally{await browser?.close().catch(()=>undefined)}
 }
 async test(input:AuthLoginRequest){const session=await this.store.load(authId(input?.id));const verified=await this.verify(session,validateBrowser(input?.browser));return this.store.checked(session.use.id,session.use.revision,verified)}
 async prepare(requests:CaptureRequest[]):Promise<AuthResolver>{
  const sessions=new Map<string,AuthSession>(),checked=new Set<string>()
  // Resolve and scope-check all selected URLs before contacting any website.
  for(const r of requests){if(!r.authProfileId)continue;let session=sessions.get(r.authProfileId);if(!session){session=await this.store.load(r.authProfileId);sessions.set(r.authProfileId,session)}assertAuthScope(session.config,r.url)}
  for(const r of requests){if(!r.authProfileId)continue;const session=sessions.get(r.authProfileId)!,engine=r.browser??'chromium',key=session.use.id+':'+engine;if(checked.has(key))continue
    const ok=await this.verify(session,engine);await this.store.checked(session.use.id,session.use.revision,ok)
    if(!ok)throw new Error('Authentication verification failed for '+session.config.name+' ('+engine+'). Refresh the session or check its verification URL and signed-in selector.')
    checked.add(key)
  }
  return id=>{const session=sessions.get(id);if(!session)throw new Error('Authentication session was not prepared');return session}
 }
}
