import {app,shell} from 'electron'
import {autoUpdater} from 'electron-updater'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import type {UpdateStatus} from '../../packages/core/src/index'
const releases='https://github.com/jc68124/website-comparison-runner/releases'
export class UpdateManager{
  private status:UpdateStatus={state:'idle',canInstall:false}
  constructor(private readonly busy:()=>boolean){
    autoUpdater.autoDownload=false
    autoUpdater.autoInstallOnAppQuit=false
    autoUpdater.allowPrerelease=false
    // Enable executable installation only when a signing publisher has been explicitly configured.
    let signed=false
    if(app.isPackaged&&!process.env.PORTABLE_EXECUTABLE_DIR&&process.platform==='win32'){
      try{const config=readFileSync(join(process.resourcesPath,'app-update.yml'),'utf8');signed=/^publisherName:\s*(?:\[\s*["']?[^\]\s]+|\r?\n\s*-\s*\S+)/m.test(config)}catch{/* no config */}
    }
    this.status.canInstall=signed
    autoUpdater.on('update-available',info=>{this.status={...this.status,state:'available',version:info.version}})
    autoUpdater.on('update-not-available',info=>{this.status={...this.status,state:'current',version:info.version}})
    autoUpdater.on('download-progress',info=>{this.status={...this.status,state:'downloading',percent:info.percent}})
    autoUpdater.on('update-downloaded',info=>{this.status={...this.status,state:'downloaded',version:info.version,percent:100}})
    autoUpdater.on('error',()=>{this.status={...this.status,state:'error',message:'Update service unavailable. Check the public releases page.'}})
  }
  snapshot(){return this.status}
  async openReleases(){await shell.openExternal(releases)}
  async check():Promise<UpdateStatus>{
    if(!app.isPackaged){this.status={...this.status,state:'unsupported',message:'Update checks require a packaged application.'};return this.status}
    if(this.status.state==='downloading'||this.status.state==='downloaded')return this.status
    this.status={...this.status,state:'checking',message:undefined}
    try{const result=await autoUpdater.checkForUpdates();if(!result&&this.status.state==='checking')this.status={...this.status,state:'unsupported',message:'No update feed configured.'}}catch{this.status={...this.status,state:'error',message:'The public update feed is unavailable. No update installed.'}}
    return this.status
  }
  async download(){if(!this.status.canInstall||this.status.state!=='available')throw new Error('Automatic installation requires a signed installer');this.status={...this.status,state:'downloading',percent:0};try{await autoUpdater.downloadUpdate()}catch{this.status={...this.status,state:'error',message:'Update download failed'};throw new Error('Update download failed')}}
  install(){if(this.busy())throw new Error('Wait for the active comparison to finish');if(!this.status.canInstall||this.status.state!=='downloaded')throw new Error('No verified update ready');autoUpdater.quitAndInstall(false,true)}
}
