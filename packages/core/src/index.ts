import type { Profile, RunState } from './profiles'
export interface Viewport { width: number; height: number }
export interface CaptureRequest { url: string; viewport: Viewport; fullPage: boolean; rules?: CaptureRules }
export interface CaptureManifest {
  id: string
  requestedUrl: string
  finalUrl: string
  capturedAt: string
  browserVersion: string
  viewport: Viewport
  fullPage: boolean
  rules?: CaptureRules
}
export interface AppInfo { version: string; platform: string; portable: boolean; dataDirectory: string }
export interface DesktopApi { appInfo(): Promise<AppInfo>; capture(request: CaptureRequest): Promise<CaptureResult>; compare(referenceId: string, targetId: string, tolerance: number): Promise<ComparisonResult>; listCaptures(): Promise<CaptureManifest[]>; loadCapture(id:string):Promise<CaptureResult>; startRun(profile:Profile, concurrency:number):Promise<string>; runState():Promise<RunState|null>; cancelRun():Promise<void> }

export function validateCaptureRequest(value: unknown): CaptureRequest {
  if (!value || typeof value !== 'object') throw new Error('Capture request is required')
  const input = value as Partial<CaptureRequest>
  if (typeof input.url !== 'string') throw new Error('URL is required')
  const url = new URL(input.url)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Use an HTTP(S) URL without embedded credentials')
  const v = input.viewport
  if (!v || ![v.width, v.height].every(n => Number.isInteger(n) && n >= 200 && n <= 3840)) throw new Error('Viewport dimensions must be integers from 200 to 3840')
  if (typeof input.fullPage !== 'boolean') throw new Error('fullPage must be boolean')
  return { url: url.href, viewport: { width: v.width, height: v.height }, fullPage: input.fullPage, rules: validateRules(input.rules) }
}

export interface DomNode { path: string; tag: string; text: string; attributes: Record<string,string>; rect: { x:number; y:number; width:number; height:number }; styles: Record<string,string> }
export interface CaptureResult { manifest: CaptureManifest; screenshot: string; nodes: DomNode[]; status: number; warnings: string[] }

export interface VisualDiff { changedPixels: number; totalPixels: number; ratio: number; width:number; height:number; diff: string; dimensionsChanged:boolean }
export interface ComparisonResult { referenceId:string; targetId:string; visual:VisualDiff; dom:DomChange[]; warnings:string[] }

export interface DomChange { kind:'added'|'removed'|'changed'; path:string; field:string; before?:string; after?:string }

export interface CaptureRules { maskSelectors:string[]; ignoreAttributes:string[]; readySelector?:string }
export function validateRules(value:unknown):CaptureRules|undefined{
  if(value===undefined)return undefined
  if(!value||typeof value!=='object')throw new Error('Invalid capture rules')
  const rules=value as Partial<CaptureRules>
  const list=(v:unknown)=>{if(!Array.isArray(v)||v.length>100||v.some(x=>typeof x!=='string'||x.length>500||!x.trim()))throw new Error('Invalid exclusion list');return v as string[]}
  if(rules.readySelector!==undefined&&(typeof rules.readySelector!=='string'||rules.readySelector.length>500))throw new Error('Invalid readiness selector')
  return {maskSelectors:list(rules.maskSelectors),ignoreAttributes:list(rules.ignoreAttributes),readySelector:rules.readySelector}
}
