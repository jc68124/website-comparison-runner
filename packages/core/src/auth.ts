import type {BrowserContext} from 'playwright'
import type {BrowserId} from './browsers'
type PlaywrightState=Awaited<ReturnType<BrowserContext['storageState']>>
// Playwright's public storageState return type may omit IndexedDB even when
// storageState({indexedDB:true}) includes it. Preserve its opaque JSON payload
// without casting away the types of cookies and localStorage.
export type SessionOrigin=PlaywrightState['origins'][number]&{indexedDB?:unknown[]}
export type SessionState=Omit<PlaywrightState,'origins'>&{origins:SessionOrigin[]}
export interface AuthConfig {name:string;origins:string[];loginUrl:string;verifyUrl:string;expectedUrl:string;selector:string}
export interface AuthProfile extends AuthConfig {id:string;revision:number;updatedAt:number;hasSession:boolean;checkedAt?:number;verified?:boolean;cookieCount:number}
export interface AuthUse {id:string;revision:number}
export interface AuthSession {use:AuthUse;config:AuthConfig;state:SessionState}
export type AuthResolver=(id:string)=>AuthSession
export type PageAuthMode='authenticated'|'anonymous'|'both'
export type AuthVariant=Exclude<PageAuthMode,'both'>
export interface PageAuthChoice {url:string;mode:PageAuthMode}
export interface AuthAssignments {pageModes?:PageAuthChoice[]; reference?:string;target?:string;overrides?:{side:'reference'|'target';url:string;profileId:string|null}[]}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function authId(value:unknown):string{if(typeof value!=='string'||!uuid.test(value))throw new Error('Invalid authentication profile');return value}
export function authUrl(value:unknown):URL{if(typeof value!=='string'||value.length>4096)throw new Error('Enter an HTTP(S) URL');let u:URL;try{u=new URL(value)}catch{throw new Error('Enter a valid HTTP(S) URL')}if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw new Error('Use HTTP(S) without embedded credentials');return u}
export function validateAuthConfig(value:unknown):AuthConfig{
 if(!value||typeof value!=='object')throw new Error('Invalid authentication configuration')
 const v=value as Partial<AuthConfig>
 if(typeof v.name!=='string'||!v.name.trim()||v.name.length>100)throw new Error('Enter a profile name (up to 100 characters)')
 if(!Array.isArray(v.origins)||!v.origins.length||v.origins.length>20)throw new Error('Specify 1–20 allowed origins')
 const origins=[...new Set(v.origins.map(s=>{const u=authUrl(s);if(u.pathname!=='/'||u.search||u.hash)throw new Error('Allowed origins must contain only scheme, host and optional port');return u.origin}))]
 const verifyUrl=authUrl(v.verifyUrl).href,loginUrl=authUrl(v.loginUrl||verifyUrl).href,expectedUrl=authUrl(v.expectedUrl||verifyUrl).href
 if(!origins.includes(new URL(verifyUrl).origin)||!origins.includes(new URL(expectedUrl).origin))throw new Error('Verification URLs must belong to an allowed origin')
 if(typeof v.selector!=='string'||v.selector.length>500)throw new Error('Invalid signed-in selector')
 if(!v.selector.trim())throw new Error('Enter a selector that is visible only when signed in')
 return {name:v.name.trim(),origins,loginUrl,verifyUrl,expectedUrl,selector:v.selector.trim()}
}
export function assertAuthScope(config:AuthConfig,url:string){if(!config.origins.includes(authUrl(url).origin))throw new Error('URL is outside the authentication profile’s allowed origins')}
export function validateAssignments(value:unknown):AuthAssignments|undefined{
 if(value===undefined)return undefined
 if(!value||typeof value!=='object')throw new Error('Invalid authentication assignments')
 const v=value as AuthAssignments
 const reference=v.reference===undefined?undefined:authId(v.reference),target=v.target===undefined?undefined:authId(v.target)
 if(v.overrides!==undefined&&(!Array.isArray(v.overrides)||v.overrides.length>4000))throw new Error('Invalid authentication overrides')
 const overrides=v.overrides?.map(o=>{if(!o||!['reference','target'].includes(o.side))throw new Error('Invalid override side');return {side:o.side,url:authUrl(o.url).href,profileId:o.profileId===null?null:authId(o.profileId)}})
 if(overrides&&new Set(overrides.map(o=>o.side+':'+o.url)).size!==overrides.length)throw new Error('Duplicate authentication override')
 if(v.pageModes!==undefined&&(!Array.isArray(v.pageModes)||v.pageModes.length>200))throw new Error('Invalid page authentication choices')
 const pageModes=v.pageModes?.map(p=>{if(!p||!['authenticated','anonymous','both'].includes(p.mode))throw new Error('Invalid page authentication mode');return {url:authUrl(p.url).href,mode:p.mode}})
 if(pageModes&&new Set(pageModes.map(p=>p.url)).size!==pageModes.length)throw new Error('Duplicate page authentication choice')
 return {reference,target,overrides,pageModes}
}
export function assignedAuth(a:AuthAssignments|undefined,side:'reference'|'target',url:string):string|undefined{
 const override=a?.overrides?.find(o=>o.side===side&&o.url===authUrl(url).href)
 return override?override.profileId??undefined:a?.[side]
}
export function resolveAuth(resolver:AuthResolver|undefined,id:string|undefined,url:string):AuthSession|undefined{
 if(!id)return undefined
 if(!resolver)throw new Error('Authentication profiles are available only in the desktop application')
 const session=resolver(authId(id));if(session.use.id!==id)throw new Error('Authentication profile mismatch')
 assertAuthScope(session.config,url);return session
}
// Imported credentials stay in the trusted process. Accept Playwright state or
// a DevTools-style array; do not rewrite cookie domains or expiry.
export function parseSession(input:unknown,config:AuthConfig,filterOutside=false):SessionState{
 if(typeof input==='string'){if(input.length>5_000_000)throw new Error('Session JSON is too large');try{input=JSON.parse(input)}catch{throw new Error('Invalid session JSON')}}
 if(Array.isArray(input))input={cookies:input,origins:[]}
 if(!input||typeof input!=='object')throw new Error('Expected cookies or Playwright storage state')
 const raw=input as {cookies?:unknown;origins?:unknown}
 if(!Array.isArray(raw.cookies)||raw.cookies.length>2000||!Array.isArray(raw.origins)||raw.origins.length>100)throw new Error('Invalid session data')
 const hosts=new Set(config.origins.map(o=>new URL(o).hostname))
 const cookies:SessionState['cookies']=[]
 for(const item of raw.cookies){
  if(!item||typeof item!=='object')throw new Error('Invalid cookie')
  const c=item as Record<string,unknown>,domain=typeof c.domain==='string'?c.domain.toLowerCase():''
  if(!hosts.has(domain.replace(/^\./,''))){if(filterOutside)continue;throw new Error('Cookie domain is not explicitly allowed by this profile')}
  if(typeof c.name!=='string'||!c.name||typeof c.value!=='string'||typeof c.path!=='string'||!c.path.startsWith('/')||typeof c.secure!=='boolean'||typeof c.httpOnly!=='boolean')throw new Error('Cookie requires name, value, domain, path, secure and httpOnly')
  const expires=c.expires??c.expirationDate??-1
  if(typeof expires!=='number'||!Number.isFinite(expires)||expires< -1)throw new Error('Invalid cookie expiration')
  if(expires!==-1&&expires<=Date.now()/1000)continue
  const sameSites:Record<string,'Strict'|'Lax'|'None'>={strict:'Strict',lax:'Lax',none:'None',no_restriction:'None',unspecified:'Lax'}
  const sameSite=typeof c.sameSite==='string'?sameSites[c.sameSite.toLowerCase()]:c.sameSite===undefined?'Lax':undefined
  if(!sameSite||!['Strict','Lax','None'].includes(sameSite))throw new Error('Invalid cookie SameSite value')
  if(c.partitionKey!==undefined&&typeof c.partitionKey!=='string')throw new Error('Unsupported partitioned cookie format')
  cookies.push({name:c.name,value:c.value,domain,path:c.path,expires,httpOnly:c.httpOnly,secure:c.secure,sameSite,...(typeof c.partitionKey==='string'?{partitionKey:c.partitionKey}:{})})
 }
 const origins:SessionState['origins']=[]
 for(const item of raw.origins){
  if(!item||typeof item!=='object'||typeof item.origin!=='string')throw new Error('Invalid storage origin')
  const origin=authUrl(item.origin).origin
  if(!config.origins.includes(origin)){if(filterOutside)continue;throw new Error('Storage origin is not allowed by this profile')}
  if(item.origin!==origin||!Array.isArray(item.localStorage)||item.localStorage.some((s:unknown)=>!s||typeof s!=='object'||typeof (s as {name?:unknown}).name!=='string'||typeof (s as {value?:unknown}).value!=='string')||(item.indexedDB!==undefined&&!Array.isArray(item.indexedDB)))throw new Error('Invalid origin storage')
  origins.push({origin,localStorage:item.localStorage.map((s:{name:string;value:string})=>({name:s.name,value:s.value})),...(item.indexedDB===undefined?{}:{indexedDB:item.indexedDB})})
 }
 if(!cookies.length&&!origins.some(o=>o.localStorage.length||o.indexedDB?.length))throw new Error('No usable session credentials for the allowed origins')
 const result={cookies,origins};if(JSON.stringify(result).length>5_000_000)throw new Error('Session data is too large')
 return result
}
export interface AuthLoginRequest {id:string;browser:BrowserId}

export function pageAuthMode(a:AuthAssignments|undefined,url:string):PageAuthMode|undefined{return a?.pageModes?.find(p=>p.url===authUrl(url).href)?.mode}
export function authVariantLabel(mode:AuthVariant):string{return mode==='authenticated'?'With auth':'Without auth'}
