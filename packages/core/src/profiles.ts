import {assignedAuth,validateAssignments,pageAuthMode,type AuthAssignments,type AuthUse,type AuthVariant} from './auth'
import { DEFAULT_COLOUR_TOLERANCE, validateCaptureRequest, type CaptureRequest, type CaptureRules, type ComparisonResult } from './index'
import {normalizeUrlGroups} from './url-groups'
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
export interface Profile { parallelPages?:number;  authentication?:AuthAssignments;  browserMatrixEnabled?:boolean; browserPairs?:BrowserPair[]; mode?:'paths'|'urls'; groups?:UrlGroup[]; name:string; reference:string; targets:string[]; paths:string[]; viewport:CaptureRequest['viewport']; fullPage:boolean; tolerance:number; rules?:CaptureRules }
export interface ComparisonCase { authMode?:AuthVariant;  label:string; reference:CaptureRequest; targets:CaptureRequest[] }
export interface CaseResult { authMode?:AuthVariant;  referenceAuthentication?:AuthUse; targetAuthentication?:AuthUse;  referenceBrowser?:BrowserId; targetBrowser?:BrowserId; label:string; target:string; referenceId?:string; targetId?:string; comparison?:ComparisonResult; error?:string }
export const defaultProfile:Profile={name:'New profile',reference:'https://example.com',targets:['https://example.org'],paths:['/'],viewport:{width:1440,height:900},fullPage:true,tolerance:DEFAULT_COLOUR_TOLERANCE}
function planUrls(p:Profile):ComparisonCase[]{
  if(!p||typeof p.name!=='string'||!p.name.trim())throw new Error('Name is required')
  if(!Number.isFinite(p.tolerance)||p.tolerance<0||p.tolerance>1)throw new Error('Invalid tolerance')
  const authentication=validateAssignments(p.authentication)
  if(p.mode==='urls'){
    const groups=normalizeUrlGroups(p.groups)
    const request=(url:string,side:'reference'|'target')=>validateCaptureRequest({url,authProfileId:assignedAuth(authentication,side,url),viewport:p.viewport,fullPage:p.fullPage,rules:p.rules})
    return groups.map((group,i)=>{
      const reference=request(group.reference,'reference'),targets=group.targets.map(url=>request(url,'target'))
      if(new Set(targets.map(t=>t.url)).size!==targets.length)throw new Error('Duplicate target in URL group '+(i+1))
      return {label:reference.url,reference,targets}
    })
  }
  if(p.mode!==undefined&&p.mode!=='paths')throw new Error('Invalid collection mode')
  if(!Array.isArray(p.paths)||!Array.isArray(p.targets)||p.paths.length<1||p.paths.length>200||p.targets.length<1||p.targets.length>10)throw new Error('Specify 1–200 paths and 1–10 targets')
  const build=(base:string,path:string,side:'reference'|'target')=>{const u=new URL(base);const full=new URL(path,u);if(full.origin!==u.origin)throw new Error('Page paths must stay on their own website');return validateCaptureRequest({url:full.href,authProfileId:assignedAuth(authentication,side,full.href),viewport:p.viewport,fullPage:p.fullPage,rules:p.rules})}
  return p.paths.map(path=>({label:path,reference:build(p.reference,path,'reference'),targets:p.targets.map(t=>build(t,path,'target'))}))
}

export function planProfile(p:Profile):ComparisonCase[]{
  const authentication=validateAssignments(p.authentication)
  const cases=planUrls(p).flatMap(c=>{
    const mode=pageAuthMode(authentication,c.reference.url)
    if(!mode)return [c] // Existing configurations retain their exact assignments.
    const variants:ComparisonCase[]=[]
    if(mode==='authenticated'||mode==='both'){
      if(c.targets.some(t=>!c.reference.authProfileId&&!t.authProfileId))throw new Error('With auth requires at least one assigned authentication profile for every comparison of '+c.reference.url)
      variants.push({...c,authMode:'authenticated'})
    }
    if(mode==='anonymous'||mode==='both')variants.push({...c,authMode:'anonymous',reference:{...c.reference,authProfileId:undefined},targets:c.targets.map(t=>({...t,authProfileId:undefined}))})
    return variants
  }),pairs=validateBrowserPairs(p.browserPairs)
  const total=cases.reduce((n,c)=>n+c.targets.length,0)*pairs.length
  if(total>10000)throw new Error('Run exceeds 10,000 comparisons; split the collection')
  // One reference capture for each page/reference browser, shared across all selected targets.
  if(p.browserPairs===undefined)return cases
  return cases.flatMap(c=>[...new Set(pairs.map(pair=>pair.reference))].map(reference=>({
    label:c.label,authMode:c.authMode,reference:{...c.reference,browser:reference},
    targets:pairs.filter(pair=>pair.reference===reference).flatMap(pair=>c.targets.map(t=>({...t,browser:pair.target})))
  })))
}

export interface RunState { cleanupPending?:boolean;  sourceRunId?:string; reusedReference?:boolean;  historyError?:string; browserMatrixEnabled?:boolean; concurrency?:number; comparisonThreads?:number; startedAt?:number; finishedAt?:number; tolerance?:number; id:string; status:'running'|'completed'|'cancelled'|'failed'; total:number; completed:number; results:CaseResult[]; error?:string }

export function resultKey(r:CaseResult):string{return (r.referenceId??'')+':'+(r.targetId??'')}
