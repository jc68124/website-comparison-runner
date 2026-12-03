import type {UrlGroup} from './profiles'
export const MAX_URL_GROUPS=200
export const MAX_URL_TARGETS=10
export const blankUrlGroup=():UrlGroup=>({reference:'',targets:['']})
export function isBlankUrlGroup(group:UrlGroup):boolean{return !group.reference.trim()&&group.targets.every(t=>!t.trim())}
export function httpUrl(value:string):URL|undefined{
  try{const url=new URL(value.trim());return ['http:','https:'].includes(url.protocol)&&!url.username&&!url.password?url:undefined}catch{return undefined}
}
export interface UrlGroupIssues {reference?:string;targets:Record<number,string>;group?:string}
export function urlGroupIssues(group:UrlGroup):UrlGroupIssues{
  const issues:UrlGroupIssues={targets:{}}
  if(isBlankUrlGroup(group))return issues
  if(!group.reference.trim())issues.reference='Enter a reference URL.'
  else if(!httpUrl(group.reference))issues.reference='Enter a valid HTTP(S) URL without credentials.'
  const seen=new Set<string>()
  if(!group.targets.some(t=>t.trim()))issues.targets[0]='Enter at least one target URL.'
  group.targets.forEach((target,index)=>{
    if(!target.trim())return
    const url=httpUrl(target)
    if(!url)issues.targets[index]='Enter a valid HTTP(S) URL without credentials.'
    else if(seen.has(url.href))issues.targets[index]='Duplicate target URL.'
    else seen.add(url.href)
  })
  if(group.targets.filter(t=>t.trim()).length>MAX_URL_TARGETS)issues.group='A pair supports up to 10 targets.'
  return issues
}
export function hasUrlGroupIssues(issues:UrlGroupIssues):boolean{return !!issues.reference||!!issues.group||Object.keys(issues.targets).length>0}
// Blank trailing rows belong to the view only. Never feed rendered
// placeholders back into the draft when editing or deleting a row.
export function urlDraftRows(groups:UrlGroup[]):UrlGroup[]{
  let end=groups.length
  while(end>0&&isBlankUrlGroup(groups[end-1]))end--
  return groups.slice(0,end)
}
export function urlEditorRows(groups:UrlGroup[]):UrlGroup[]{
  const draft=urlDraftRows(groups)
  if(!draft.length)return [blankUrlGroup()]
  const last=draft[draft.length-1]
  // Entry and validation are separate: a typed pair can be edited or fixed
  // later, without blocking entry of the next pair.
  if(draft.filter(g=>!isBlankUrlGroup(g)).length>=MAX_URL_GROUPS||!last.reference.trim()||!last.targets.some(t=>t.trim()))return draft
  return [...draft,blankUrlGroup()]
}
export function updateUrlEditorRow(groups:UrlGroup[],index:number,group:UrlGroup):UrlGroup[]{
  const draft=urlDraftRows(groups)
  if(!Number.isInteger(index)||index<0||index>=urlEditorRows(groups).length)return draft
  if(index===draft.length){if(!isBlankUrlGroup(group))draft.push(group)}
  else draft[index]=group
  return urlDraftRows(draft)
}
export function removeUrlEditorRow(groups:UrlGroup[],index:number):UrlGroup[]{
  return urlDraftRows(urlDraftRows(groups).filter((_,i)=>i!==index))
}
export function normalizeUrlGroups(value:unknown):UrlGroup[]{
  if(!Array.isArray(value))throw new Error('Add at least one URL pair.')
  const result:UrlGroup[]=[]
  for(let i=0;i<value.length;i++){
    const group=value[i] as Partial<UrlGroup>|null
    if(!group||typeof group.reference!=='string'||!Array.isArray(group.targets)||group.targets.some(t=>typeof t!=='string'))throw new Error('Row '+(i+1)+': Invalid URL pair.')
    const validGroup:UrlGroup={reference:group.reference,targets:group.targets}
    if(isBlankUrlGroup(validGroup))continue
    const issues=urlGroupIssues(validGroup)
    const target=Object.entries(issues.targets)[0]
    const error=issues.reference?'Reference: '+issues.reference:target?'Target '+(Number(target[0])+1)+': '+target[1]:issues.group
    if(error)throw new Error('Row '+(i+1)+': '+error)
    result.push({reference:validGroup.reference.trim(),targets:validGroup.targets.map(t=>t.trim()).filter(Boolean)})
  }
  if(!result.length)throw new Error('Add at least one complete URL pair.')
  if(result.length>MAX_URL_GROUPS)throw new Error('A collection supports up to 200 URL pairs.')
  return result
}
