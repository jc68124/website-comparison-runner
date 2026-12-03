import { DEFAULT_COLOUR_TOLERANCE, validateCaptureRequest, type CaptureRequest, type CaptureRules, type ComparisonResult } from './index'
import {validateBrowser,browserLabels,type BrowserId} from './browsers'
export interface BrowserPair {reference:BrowserId;target:BrowserId}
export const defaultBrowserPairs:BrowserPair[]=[{reference:'chromium',target:'chromium'}]
export function browserPairLabel(reference:BrowserId='chromium',target:BrowserId='chromium'):string{return browserLabels[reference]+' → '+browserLabels[target]}
export function isMatrixRun(profile:Pick<Profile,'browserMatrixEnabled'|'browserPairs'>):boolean{
  return profile.browserMatrixEnabled??(!!profile.browserPairs&&(profile.browserPairs.length>1||profile.browserPairs.some(p=>p.reference!==p.target)))
}
export function resultBrowserLabel(reference:BrowserId='chromium',target:BrowserId='chromium',matrix=false):string{return matrix||reference!==target?browserPairLabel(reference,target):browserLabels[reference]}
export function validateBrowserPairs(value:unknown):BrowserPair[]{
  if(value===undefined)return defaultBrowserPairs.map(p=>({...p}))
  if(!Array.isArray(value)||value.length<1||value.length>25)throw new Error('Select 1–25 browser pairs')
  const pairs=value.map(pair=>{if(!pair||typeof pair!=='object')throw new Error('Invalid browser pair');return {reference:validateBrowser(pair.reference),target:validateBrowser(pair.target)}})
  if(new Set(pairs.map(p=>p.reference+':'+p.target)).size!==pairs.length)throw new Error('Duplicate browser pair')
  return pairs
}
export interface UrlGroup { reference:string; targets:string[] }
export interface Profile { browserMatrixEnabled?:boolean; browserPairs?:BrowserPair[]; mode?:'paths'|'urls'; groups?:UrlGroup[]; name:string; reference:string; targets:string[]; paths:string[]; viewport:CaptureRequest['viewport']; fullPage:boolean; tolerance:number; rules?:CaptureRules }
export interface ComparisonCase { label:string; reference:CaptureRequest; targets:CaptureRequest[] }
export interface CaseResult { referenceBrowser?:BrowserId; targetBrowser?:BrowserId; label:string; target:string; referenceId?:string; targetId?:string; comparison?:ComparisonResult; error?:string }
export const defaultProfile:Profile={name:'New profile',reference:'https://example.com',targets:['https://example.org'],paths:['/'],viewport:{width:1440,height:900},fullPage:true,tolerance:DEFAULT_COLOUR_TOLERANCE}
function planUrls(p:Profile):ComparisonCase[]{
  if(!p||typeof p.name!=='string'||!p.name.trim())throw new Error('Name is required')
  if(!Number.isFinite(p.tolerance)||p.tolerance<0||p.tolerance>1)throw new Error('Invalid tolerance')
  if(p.mode==='urls'){
    if(!Array.isArray(p.groups)||p.groups.length<1||p.groups.length>200)throw new Error('Specify 1–200 URL groups')
    const request=(url:string)=>validateCaptureRequest({url,viewport:p.viewport,fullPage:p.fullPage,rules:p.rules})
    return p.groups.map((group,i)=>{
      if(!group||!Array.isArray(group.targets)||group.targets.length<1||group.targets.length>10)throw new Error('Each URL group requires 1–10 targets')
      const reference=request(group.reference),targets=group.targets.map(request)
      if(new Set(targets.map(t=>t.url)).size!==targets.length)throw new Error('Duplicate target in URL group '+(i+1))
      return {label:reference.url,reference,targets}
    })
  }
  if(p.mode!==undefined&&p.mode!=='paths')throw new Error('Invalid collection mode')
  if(!Array.isArray(p.paths)||!Array.isArray(p.targets)||p.paths.length<1||p.paths.length>200||p.targets.length<1||p.targets.length>10)throw new Error('Specify 1–200 paths and 1–10 targets')
  const build=(base:string,path:string)=>{const u=new URL(base);const full=new URL(path,u);if(full.origin!==u.origin)throw new Error('Page paths must stay on their own website');return validateCaptureRequest({url:full.href,viewport:p.viewport,fullPage:p.fullPage,rules:p.rules})}
  return p.paths.map(path=>({label:path,reference:build(p.reference,path),targets:p.targets.map(t=>build(t,path))}))
}

export function planProfile(p:Profile):ComparisonCase[]{
  const cases=planUrls(p),pairs=validateBrowserPairs(p.browserPairs)
  const total=cases.reduce((n,c)=>n+c.targets.length,0)*pairs.length
  if(total>10000)throw new Error('Run exceeds 10,000 comparisons; split the collection')
  // One reference capture for each page/reference browser, shared across all selected targets.
  if(p.browserPairs===undefined)return cases
  return cases.flatMap(c=>[...new Set(pairs.map(pair=>pair.reference))].map(reference=>({
    label:c.label,reference:{...c.reference,browser:reference},
    targets:pairs.filter(pair=>pair.reference===reference).flatMap(pair=>c.targets.map(t=>({...t,browser:pair.target})))
  })))
}

export interface RunState { browserMatrixEnabled?:boolean; concurrency?:number; comparisonThreads?:number; startedAt?:number; finishedAt?:number; tolerance?:number; id:string; status:'running'|'completed'|'cancelled'|'failed'; total:number; completed:number; results:CaseResult[]; error?:string }

export function resultKey(r:CaseResult):string{return (r.referenceId??'')+':'+(r.targetId??'')}
