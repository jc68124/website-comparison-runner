import {stripVTControlCharacters} from 'node:util'
import {spawn, type ChildProcess} from 'node:child_process'
import {mkdir,readdir,rm} from 'node:fs/promises'
import {dirname,join} from 'node:path'
import {browserIds,browserLabels,managedBrowser,type BrowserInventory,type BrowserEntry,type BrowserId} from '../../packages/core/src/browsers'
import {launchBrowser} from '../../packages/core/src/browser-runtime'
export class BrowserManager{
  private entries:BrowserEntry[]=browserIds.map(id=>({id,state:'unknown'}))
  private operation:BrowserInventory['operation']
  private child?:ChildProcess
  constructor(private readonly directory:string){}
  get active(){return !!this.operation}
  snapshot():BrowserInventory{return {directory:this.directory,entries:this.entries.map(e=>({...e})),operation:this.operation?{...this.operation}:undefined}}
  cancel(){this.child?.kill()}
  private async probe(id:BrowserId):Promise<BrowserEntry>{
    try{const browser=await launchBrowser(id,10000);try{return {id,state:'ready',version:browser.version()}}finally{await browser.close()}}
    catch{return {id,state:'unavailable',message:id==='chrome'||id==='edge'?'Not detected or could not launch':'Compatible browser missing or could not launch'}}
  }
  private async update(id:BrowserId){const entry=await this.probe(id);this.entries=this.entries.map(e=>e.id===id?entry:e)}
  async refresh(){
    if(this.active)throw new Error('Browser operation already running')
    this.operation={kind:'refresh',message:'Checking browser availability…'}
    try{this.entries=await Promise.all(browserIds.map(id=>this.probe(id)));return this.snapshot()}
    finally{this.operation=undefined}
  }
  async install(value:unknown){
    const id=managedBrowser(value)
    if(this.active)throw new Error('Browser operation already running')
    this.operation={id,kind:'install',message:'Preparing '+browserLabels[id]+' download…'}
    try{
      await mkdir(this.directory,{recursive:true})
      const cli=join(dirname(require.resolve('playwright/package.json')),'cli.js')
      await new Promise<void>((resolve,reject)=>{
        const child=spawn(process.execPath,[cli,'install','--force',...(id==='chromium'?['--only-shell']:[]),id],{windowsHide:true,env:{...process.env,ELECTRON_RUN_AS_NODE:'1',PLAYWRIGHT_BROWSERS_PATH:this.directory},stdio:['ignore','pipe','pipe']})
        this.child=child
        const output=(chunk:Buffer)=>{const line=stripVTControlCharacters(chunk.toString()).split(/[\r\n]+/).map(s=>s.trim()).filter(Boolean).at(-1);if(line&&this.operation)this.operation.message=line.slice(0,220)}
        child.stdout?.on('data',output);child.stderr?.on('data',output)
        child.once('error',reject);child.once('close',code=>code===0?resolve():reject(new Error('Browser download failed. Check your connection and retry.')))
      })
      await this.update(id)
      if(this.entries.find(e=>e.id===id)?.state!=='ready')throw new Error('Browser downloaded but could not launch. Try repair.')
    }finally{this.child=undefined;this.operation=undefined}
  }
  async remove(value:unknown){
    const id=managedBrowser(value)
    if(this.active)throw new Error('Browser operation already running')
    this.operation={id,kind:'remove',message:'Removing '+browserLabels[id]+'…'}
    try{
      await mkdir(this.directory,{recursive:true})
      const pattern=id==='chromium'?/^chromium(?:_headless_shell)?-\d+$/:id==='firefox'?/^firefox-\d+$/:/^webkit-\d+$/
      for(const name of await readdir(this.directory))if(pattern.test(name))await rm(join(this.directory,name),{recursive:true,force:true})
      await this.update(id)
    }finally{this.operation=undefined}
  }
}
