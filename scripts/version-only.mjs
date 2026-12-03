import {execFileSync} from 'node:child_process'
import {isDeepStrictEqual} from 'node:util'
import {pathToFileURL} from 'node:url'

const stable=/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
export function isVersionOnly(changes,before,after,changelog,readBefore){
  if(!Array.isArray(changes)||!changes.length)return false
  if(!changes.some(c=>c.status==='M'&&c.path==='package.json')||!changes.some(c=>c.status==='M'&&c.path==='CHANGELOG.md'))return false
  if(!changes.some(c=>c.status==='D'&&/^\.changeset\/[a-zA-Z0-9_-]+\.md$/.test(c.path)))return false
  for(const {status,path} of changes){
    if(status==='M'&&(path==='package.json'||path==='CHANGELOG.md'))continue
    if(status!=='D'||!/^\.changeset\/[a-zA-Z0-9_-]+\.md$/.test(path)||path==='.changeset/README.md')return false
    // Only consume actual release notes, never Changesets configuration or documentation.
    if(!/^---\r?\n(?:"website-comparison-runner"|website-comparison-runner): (?:patch|minor|major)\r?\n---(?:\r?\n|$)/.test(readBefore(path)))return false
  }
  const {version:oldVersion,...oldPackage}=before
  const {version:newVersion,...newPackage}=after
  if(typeof oldVersion!=='string'||typeof newVersion!=='string'||!stable.test(oldVersion)||!stable.test(newVersion)||!isDeepStrictEqual(oldPackage,newPackage))return false
  const old=oldVersion.split('.').map(BigInt),next=newVersion.split('.').map(BigInt)
  const first=next.findIndex((n,i)=>n!==old[i])
  if(first<0||next[first]<=old[first])return false
  return changelog.split(/\r?\n/).includes('## '+newVersion)
}

function git(args){return execFileSync('git',args,{encoding:'utf8',maxBuffer:8*1024*1024})}
export function classify(base,head){
  if(!/^[0-9a-f]{40}$/i.test(base)||head!=='HEAD')return false
  const fields=git(['diff','--name-status','--no-renames','-z',base,head]).split('\0')
  fields.pop()
  if(fields.length%2)return false
  const changes=[]
  for(let i=0;i<fields.length;i+=2)changes.push({status:fields[i],path:fields[i+1]})
  const read=(rev,path)=>git(['show',rev+':'+path])
  // Reject everything outside the narrow allowlist, including lockfile additions/updates.
  if(changes.some(c=>!['package.json','CHANGELOG.md'].includes(c.path)&&!(c.status==='D'&&c.path.startsWith('.changeset/'))))return false
  return isVersionOnly(changes,JSON.parse(read(base,'package.json')),JSON.parse(read(head,'package.json')),read(head,'CHANGELOG.md'),path=>read(base,path))
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{console.log(classify(process.argv[2],process.argv[3])?'true':'false')}
  catch{console.log('false')}
}
