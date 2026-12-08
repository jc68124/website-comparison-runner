import {randomUUID} from 'node:crypto'
import {mkdir,readFile,readdir,rename,rm,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {authId,validateAuthConfig,parseSession,type AuthProfile,type AuthSession,type AuthConfig,type SessionState} from '../../packages/core/src/auth'
export interface SecretCodec {available():boolean;encrypt(value:string):Buffer;decrypt(value:Buffer):string}
interface Entry {profile:AuthProfile;encrypted?:string}
export class AuthStore{
 constructor(private readonly root:string,private readonly codec:SecretCodec){}
 private path(id:unknown){return join(this.root,authId(id)+'.json')}
 private async read(id:string):Promise<Entry>{try{return JSON.parse(await readFile(this.path(id),'utf8')) as Entry}catch{throw new Error('Authentication profile is unavailable. Select or recreate it in Authentication profiles.')}}
 private async write(entry:Entry){await mkdir(this.root,{recursive:true,mode:0o700});const path=this.path(entry.profile.id),tmp=path+'.'+randomUUID()+'.tmp';try{await writeFile(tmp,JSON.stringify(entry),{flag:'wx',mode:0o600});await rename(tmp,path)}finally{await rm(tmp,{force:true})}return entry.profile}
 async list():Promise<AuthProfile[]>{await mkdir(this.root,{recursive:true,mode:0o700});const result:AuthProfile[]=[];for(const file of await readdir(this.root)){if(!/^[0-9a-f-]{36}\.json$/i.test(file))continue;try{result.push((await this.read(file.slice(0,-5))).profile)}catch{/* unreadable profiles are not usable */}}return result.sort((a,b)=>a.name.localeCompare(b.name))}
 async get(id:string){return (await this.read(id)).profile}
 async save(id:string|undefined,input:unknown){const config=validateAuthConfig(input);const old=id?await this.read(id):undefined
  // Changing the allowed origins invalidates credentials rather than widening them.
  const keep=old&&JSON.stringify([...old.profile.origins].sort())===JSON.stringify([...config.origins].sort())
  const profile:AuthProfile={...config,id:old?.profile.id??randomUUID(),revision:(old?.profile.revision??0)+1,updatedAt:Date.now(),hasSession:!!(keep&&old.encrypted),cookieCount:keep?(old?.profile.cookieCount??0):0}
  return this.write({profile,encrypted:keep?old?.encrypted:undefined})
 }
 async replace(id:string,input:unknown,filterOutside=false){const entry=await this.read(id);if(!this.codec.available())throw new Error('OS-backed encryption is unavailable; session data was not saved.')
  const state=parseSession(input,entry.profile,filterOutside)
  const encrypted=this.codec.encrypt(JSON.stringify(state)).toString('base64')
  return this.write({encrypted,profile:{...entry.profile,revision:entry.profile.revision+1,updatedAt:Date.now(),hasSession:true,cookieCount:state.cookies.length,verified:undefined,checkedAt:undefined}})
 }
 async load(id:string):Promise<AuthSession>{const e=await this.read(id);if(!e.encrypted||!this.codec.available())throw new Error('No accessible saved session for '+e.profile.name+'. Import cookies or sign in.')
  let state:SessionState
  try{state=parseSession(this.codec.decrypt(Buffer.from(e.encrypted,'base64')),e.profile)}catch{throw new Error('Saved session for '+e.profile.name+' is expired or cannot be restored. Refresh it.')}
  return {use:{id:e.profile.id,revision:e.profile.revision},config:validateAuthConfig(e.profile),state}
 }
 async checked(id:string,revision:number,verified:boolean){const e=await this.read(id);if(e.profile.revision!==revision)throw new Error('Session changed during verification');return this.write({...e,profile:{...e.profile,verified,checkedAt:Date.now()}})}
 async remove(id:string){await this.read(id);await rm(this.path(id))}
}
