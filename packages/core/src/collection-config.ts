import {validateRules} from './index'
import {validateAssignments} from './auth'
import {planProfile,validateBrowserPairs,type Profile} from './profiles'
import {normalizeUrlGroups,httpUrl} from './url-groups'
export const MAX_CONFIG_BYTES=2_000_000
export const MAX_IMPORT_COLLECTIONS=200
export function parallelPages(value:unknown=4):number{
 if(typeof value!=='number'||!Number.isInteger(value)||value<1||value>8)throw new Error('Parallel pages must be 1–8')
 return value
}
function strings(value:unknown,label:string,max:number):string[]{
 if(!Array.isArray(value)||value.length>max||value.some(v=>typeof v!=='string'||v.length>4096))throw new Error('Invalid '+label)
 return value.map(v=>v.trim()).filter(Boolean)
}
function website(value:unknown):string{
 if(typeof value!=='string'||value.length>4096||!httpUrl(value))throw new Error('Enter a valid HTTP(S) website without embedded credentials')
 return value.trim()
}
// Only recognised configuration fields can enter local storage or an export.
// Authentication references are IDs, never cookie or storage-state values.
export function normalizeCollection(value:unknown):Profile{
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid collection')
 const p=value as Partial<Profile>
 if(typeof p.name!=='string'||!p.name.trim()||p.name.trim().length>120)throw new Error('Enter a collection name (1–120 characters)')
 if(p.mode!==undefined&&p.mode!=='paths'&&p.mode!=='urls')throw new Error('Invalid collection mode')
 if(!p.viewport||!Number.isInteger(p.viewport.width)||!Number.isInteger(p.viewport.height)||p.viewport.width<200||p.viewport.width>3840||p.viewport.height<200||p.viewport.height>3840)throw new Error('Viewport dimensions must be integers from 200 to 3840')
 if(typeof p.fullPage!=='boolean'||typeof p.tolerance!=='number'||!Number.isFinite(p.tolerance)||p.tolerance<0||p.tolerance>1)throw new Error('Invalid capture settings')
 if(p.browserMatrixEnabled!==undefined&&typeof p.browserMatrixEnabled!=='boolean')throw new Error('Invalid browser matrix setting')
 const mode=p.mode??'paths'
 const result:Profile={name:p.name.trim(),mode,reference:'',targets:[],paths:[],viewport:{width:p.viewport.width,height:p.viewport.height},fullPage:p.fullPage,tolerance:p.tolerance,parallelPages:parallelPages(p.parallelPages),rules:validateRules(p.rules),authentication:validateAssignments(p.authentication),browserPairs:p.browserPairs===undefined?undefined:validateBrowserPairs(p.browserPairs),browserMatrixEnabled:p.browserMatrixEnabled}
 if(mode==='urls'){
  result.groups=normalizeUrlGroups(p.groups)
 }else{
  result.reference=website(p.reference);result.targets=strings(p.targets,'target websites',10).map(website);result.paths=strings(p.paths,'page paths',200)
  if(!result.paths.length||!result.targets.length)throw new Error('Add at least one page path and target website')
  if(result.paths.some(path=>!path.startsWith('/')||path.startsWith('//')))throw new Error('Page paths must start with a single /')
 }
 planProfile(result)
 return result
}
export function parseCollections(json:string):Profile[]{
 if(typeof json!=='string'||new TextEncoder().encode(json).length>MAX_CONFIG_BYTES)throw new Error('Configuration exceeds 2 MB')
 let raw:unknown
 try{raw=JSON.parse(json.replace(/^\uFEFF/,''))}catch{throw new Error('Invalid configuration JSON')}
 const entries=Array.isArray(raw)?raw:[raw]
 if(!entries.length||entries.length>MAX_IMPORT_COLLECTIONS)throw new Error('Import 1–200 collections at a time')
 return entries.map((entry,i)=>{try{return normalizeCollection(entry)}catch(e){throw new Error('Collection '+(i+1)+': '+(e instanceof Error?e.message:String(e)))}})
}
export function serializeCollections(profiles:readonly Profile[],single=false):string{
 if(!Array.isArray(profiles)||typeof single!=='boolean'||!profiles.length||profiles.length>MAX_IMPORT_COLLECTIONS||single&&profiles.length!==1)throw new Error('Export 1–200 collections at a time')
 const clean=profiles.map(normalizeCollection),json=JSON.stringify(single?clean[0]:clean,null,2)+'\n'
 if(new TextEncoder().encode(json).length>MAX_CONFIG_BYTES)throw new Error('Configuration exceeds 2 MB')
 return json
}
export function importCopies(existing:readonly Profile[],incoming:readonly Profile[]):Profile[]{
 const names=new Set(existing.map(p=>p.name.toLowerCase())),copies:Profile[]=[]
 for(const profile of incoming){
  let name=profile.name,n=2
  while(names.has(name.toLowerCase())){const suffix=' ('+(n++)+')';name=profile.name.slice(0,120-suffix.length)+suffix}
  names.add(name.toLowerCase());copies.push({...profile,name})
 }
 return copies
}
function pathOf(u:URL){return u.pathname+u.search+u.hash}
function exactComparisons(p:Profile){
 return planProfile(p).flatMap(c=>c.targets.map(t=>JSON.stringify([c.authMode,c.reference,t]))).sort()
}
export function convertToSharedPaths(input:Profile):Profile{
 const profile=normalizeCollection(input)
 if(profile.mode!=='urls')return profile
 const groups=profile.groups!,first=new URL(groups[0].reference),reference=first.origin
 const targets=groups[0].targets.map(t=>new URL(t).origin)
 if(new Set(targets).size!==targets.length)throw new Error('Shared page paths require distinct target websites.')
 const paths:string[]=[]
 for(const [i,g] of groups.entries()){
  const r=new URL(g.reference),path=pathOf(r),urls=g.targets.map(t=>new URL(t))
  if(r.origin!==reference||urls.length!==targets.length||urls.some(t=>pathOf(t)!==path)||targets.some(t=>!urls.some(u=>u.origin===t))||paths.includes(path))throw new Error('URL pair '+(i+1)+' cannot be converted without changing comparisons. Every pair must use the same websites and matching paths, queries and fragments.')
  paths.push(path)
 }
 const converted:Profile={...profile,mode:'paths',reference,targets,paths,groups:undefined}
 if(JSON.stringify(exactComparisons(profile))!==JSON.stringify(exactComparisons(converted)))throw new Error('Conversion would change the original comparison requests.')
 return converted
}
export function convertToPairedUrls(input:Profile):Profile{
 const profile=normalizeCollection(input)
 if(profile.mode==='urls')return profile
 const cases=planProfile({...profile,browserPairs:undefined,authentication:undefined})
 const converted:Profile={...profile,mode:'urls',groups:cases.map(c=>({reference:c.reference.url,targets:c.targets.map(t=>t.url)})),reference:'',targets:[],paths:[]}
 if(JSON.stringify(exactComparisons(profile))!==JSON.stringify(exactComparisons(converted)))throw new Error('Conversion would change the original comparison requests.')
 return normalizeCollection(converted)
}
