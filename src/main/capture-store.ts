import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { CaptureManifest, CaptureResult } from '../../packages/core/src/index'
export class CaptureStore{
  constructor(private readonly root:string){}
  private id(value:unknown):string{if(typeof value!=='string'||!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(value))throw new Error('Invalid snapshot ID');return value}
  async save(result:CaptureResult){const id=this.id(result.manifest.id);await mkdir(this.root,{recursive:true});const temp=join(this.root,'.tmp-'+id);await mkdir(temp);try{await writeFile(join(temp,'manifest.json'),JSON.stringify(result.manifest),{flag:'wx'});await writeFile(join(temp,'capture.json'),JSON.stringify(result),{flag:'wx'});await rename(temp,join(this.root,id))}catch(e){await rm(temp,{recursive:true,force:true});throw e}}
  async load(id:unknown):Promise<CaptureResult>{return JSON.parse(await readFile(join(this.root,this.id(id),'capture.json'),'utf8'))}
  async list():Promise<CaptureManifest[]>{await mkdir(this.root,{recursive:true});const items=await readdir(this.root,{withFileTypes:true});const result:CaptureManifest[]=[];for(const item of items){if(!item.isDirectory()||item.name.startsWith('.'))continue;try{result.push(JSON.parse(await readFile(join(this.root,this.id(item.name),'manifest.json'),'utf8')))}catch{/* invalid or damaged entry */}}return result.sort((a,b)=>b.capturedAt.localeCompare(a.capturedAt))}
}
