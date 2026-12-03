import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'

// Only known renderer and documentation changes qualify for Chromium-only
// PR tests. Unknown paths and classification failures require full coverage.
export function browserScope(paths){
  if(!Array.isArray(paths)||!paths.length)return 'full'
  return paths.every(path=>typeof path==='string'&&(
    path.startsWith('src/renderer/')||
    path.startsWith('docs/')||
    path==='README.md'||
    path==='CHANGELOG.md'||
    /^\.changeset\/[a-zA-Z0-9_-]+\.md$/.test(path)
  ))?'chromium':'full'
}
export function classify(base){
  if(!/^[0-9a-f]{40}$/i.test(base??''))return 'full'
  try{
    const changes=execFileSync('git',['diff','--name-only','--no-renames','-z',base,'HEAD'],{encoding:'utf8',maxBuffer:8*1024*1024}).split('\0')
    changes.pop()
    return browserScope(changes)
  }catch{return 'full'}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(classify(process.argv[2]))
