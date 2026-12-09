import type {ReviewDecision,ReviewDecisions} from './review'
export * from './browsers'
import {validateBrowser,type BrowserId,type BrowserInventory} from './browsers'
import {authId,type AuthConfig,type AuthProfile,type AuthUse,type AuthLoginRequest} from './auth'
import type {NavigationIssue,NavigationWarnings} from './navigation'
import type {RerunRequest} from './rerun'
import type {HistoryRecord,HistorySummary,QuickSettings,QuickOutcome} from './history'
import type { Profile, RunState } from './profiles'
export interface Viewport { width: number; height: number }
export interface CaptureRequest { authProfileId?:string;  browser?:BrowserId; url: string; viewport: Viewport; fullPage: boolean; rules?: CaptureRules }
export interface CaptureManifest {
  domCaptureVersion?:number
  id: string
  requestedUrl: string
  finalUrl: string
  authentication?:AuthUse
  httpStatus?: number
  navigationIssues?: NavigationIssue[]
  capturedAt: string
  browser?:BrowserId
  browserVersion: string
  viewport: Viewport
  fullPage: boolean
  rules?: CaptureRules
}
export interface AppInfo { distribution:'installed'|'development'|'portable'; version: string; platform: string; portable: boolean; dataDirectory: string }
export interface DesktopApi { exportCollections(profiles:Profile[],single:boolean):Promise<boolean>; copyCollections(profiles:Profile[],single:boolean):Promise<void>;  decideReview(id:string,key:string,decision:ReviewDecision):Promise<ReviewDecisions>;  listAuthProfiles():Promise<AuthProfile[]>; saveAuthProfile(id:string|undefined,config:AuthConfig):Promise<AuthProfile>; importAuthSession(id:string,json:string):Promise<AuthProfile>; deleteAuthProfile(id:string):Promise<void>; beginAuthLogin(input:AuthLoginRequest):Promise<void>; finishAuthLogin():Promise<AuthProfile>; cancelAuthLogin():Promise<void>; testAuthProfile(input:AuthLoginRequest):Promise<AuthProfile>;  rerunSelected(input:RerunRequest):Promise<string>; reviewHistory(id:string,keys:string[]):Promise<string[]>;  quickRun(settings:QuickSettings):Promise<QuickOutcome>; quickStage():Promise<string>; listHistory():Promise<HistorySummary[]>; loadHistory(id:string):Promise<HistoryRecord>; deleteHistory(id:string):Promise<void>; approveHistory(id:string,keys:string[]):Promise<string[]>; exportHistory(id:string):Promise<boolean>;  appInfo(): Promise<AppInfo>; browserInventory(): Promise<BrowserInventory>; refreshBrowsers(): Promise<BrowserInventory>; installBrowser(id:BrowserId): Promise<void>; removeBrowser(id:BrowserId): Promise<void>;  capture(request: CaptureRequest): Promise<CaptureResult>; compare(referenceId: string, targetId: string, tolerance: number): Promise<ComparisonResult>; listCaptures(): Promise<CaptureManifest[]>; loadCapture(id:string):Promise<CaptureResult>; startRun(profile:Profile, concurrency:number):Promise<string>; runState():Promise<RunState|null>; cancelRun():Promise<void>; discover(url:string,limit:number,browser?:BrowserId):Promise<string[]>; exportReport(approved:string[]):Promise<boolean>; checkUpdates():Promise<UpdateStatus>; openReleases():Promise<void>; downloadUpdate():Promise<void>; installUpdate():Promise<void>; updateStatus():Promise<UpdateStatus> }

export function validateCaptureRequest(value: unknown): CaptureRequest {
  if (!value || typeof value !== 'object') throw new Error('Capture request is required')
  const input = value as Partial<CaptureRequest>
  if (typeof input.url !== 'string') throw new Error('URL is required')
  const url = new URL(input.url)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Use an HTTP(S) URL without embedded credentials')
  const v = input.viewport
  if (!v || ![v.width, v.height].every(n => Number.isInteger(n) && n >= 200 && n <= 3840)) throw new Error('Viewport dimensions must be integers from 200 to 3840')
  if (typeof input.fullPage !== 'boolean') throw new Error('fullPage must be boolean')
  return { ...(input.browser===undefined?{}:{browser:validateBrowser(input.browser)}), url: url.href, ...(input.authProfileId===undefined?{}:{authProfileId:authId(input.authProfileId)}), viewport: { width: v.width, height: v.height }, fullPage: input.fullPage, rules: validateRules(input.rules) }
}

export interface DomNode { path: string; tag: string; namespace?:string; text: string; attributes: Record<string,string>; rect: { x:number; y:number; width:number; height:number }; styles: Record<string,string> }
export interface CaptureResult { manifest: CaptureManifest; screenshot: string; nodes: DomNode[]; status: number; warnings: string[] }

export const DEFAULT_COLOUR_TOLERANCE=0
export interface VisualDiff { firstChange?:{x:number;y:number}; changedPixels: number; totalPixels: number; ratio: number; width:number; height:number; diff: string; mask?:string; dimensionsChanged:boolean }
export interface ComparisonResult { domCaptureVersion?:number;  navigationWarnings?:NavigationWarnings;  referenceId:string; targetId:string; visual:VisualDiff; dom:DomChange[]; warnings:string[] }

export interface DomChange { kind:'added'|'removed'|'changed'; path:string; field:string; before?:string; after?:string; referencePath?:string; targetPath?:string }

export type DomTextMode='exact'|'ignore-whitespace'|'ignore-text'
export interface CaptureRules { textMode?:DomTextMode; maskSelectors:string[]; ignoreAttributes:string[]; readySelector?:string; steps?:JourneyStep[]; compareStyles?:boolean; compareLayout?:boolean; layoutTolerance?:number }
export function validateRules(value:unknown):CaptureRules|undefined{
  if(value===undefined)return undefined
  if(!value||typeof value!=='object')throw new Error('Invalid capture rules')
  const rules=value as Partial<CaptureRules>
  const list=(v:unknown)=>{if(!Array.isArray(v)||v.length>100||v.some(x=>typeof x!=='string'||x.length>500||!x.trim()))throw new Error('Invalid exclusion list');return v as string[]}
  if(rules.readySelector!==undefined&&(typeof rules.readySelector!=='string'||rules.readySelector.length>500))throw new Error('Invalid readiness selector')
  if(rules.textMode!==undefined&&rules.textMode!=='exact'&&rules.textMode!=='ignore-whitespace'&&rules.textMode!=='ignore-text')throw new Error('Invalid DOM text comparison mode')
  if(rules.compareStyles!==undefined&&typeof rules.compareStyles!=='boolean')throw new Error('Invalid style option')
  if(rules.compareLayout!==undefined&&typeof rules.compareLayout!=='boolean')throw new Error('Invalid layout option')
  if(rules.layoutTolerance!==undefined&&(!Number.isFinite(rules.layoutTolerance)||rules.layoutTolerance<0||rules.layoutTolerance>100))throw new Error('Invalid layout tolerance')
  return {maskSelectors:list(rules.maskSelectors),ignoreAttributes:list(rules.ignoreAttributes),readySelector:rules.readySelector,...(rules.textMode===undefined?{}:{textMode:rules.textMode}), ... (rules.steps===undefined?{}:{steps:validateJourney(rules.steps)}),...(rules.compareStyles===undefined?{}:{compareStyles:rules.compareStyles}),...(rules.compareLayout===undefined?{}:{compareLayout:rules.compareLayout}),...(rules.layoutTolerance===undefined?{}:{layoutTolerance:rules.layoutTolerance})}
}

export type JourneyStep = { action:'click'|'wait'|'check'|'uncheck';selector:string } | {action:'fill'|'select'|'press';selector:string;value:string} | {action:'fillSecret';selector:string;env:string}
export function validateJourney(input:unknown):JourneyStep[]{
  if(!Array.isArray(input)||input.length>50)throw new Error('Specify at most 50 journey steps')
  return input.map((step:unknown)=>{
    if(!step||typeof step!=='object')throw new Error('Invalid step')
    const s=step as Record<string,unknown>
    if(typeof s.selector!=='string'||!s.selector.trim()||s.selector.length>500)throw new Error('Invalid step selector')
    const selector=s.selector
    switch(s.action){
      case 'click':case 'wait':case 'check':case 'uncheck':return {action:s.action,selector}
      case 'fill':case 'select':case 'press':
        if(typeof s.value!=='string'||s.value.length>2000)throw new Error('Invalid step value')
        return {action:s.action,selector,value:s.value}
      case 'fillSecret':
        if(typeof s.env!=='string'||!/^WCR_SECRET_[A-Z0-9_]+$/.test(s.env))throw new Error('Secret must reference WCR_SECRET_* environment variable')
        return {action:s.action,selector,env:s.env}
      default:throw new Error('Unsupported step action')
    }
  })
}

export interface UpdateStatus { state:'idle'|'checking'|'current'|'available'|'downloading'|'downloaded'|'error'|'unsupported'; version?:string; message?:string; percent?:number; canInstall:boolean; publisherConfigured:boolean }
