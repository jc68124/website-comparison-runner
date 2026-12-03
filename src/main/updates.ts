import {app,dialog,shell} from 'electron'
import {autoUpdater} from 'electron-updater'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import type {UpdateStatus} from '../../packages/core/src/index'
import {updatePolicy} from '../../packages/core/src/update-policy'
const releases='https://github.com/jc68124/website-comparison-runner/releases'
export class UpdateManager{
  private status:UpdateStatus
  private readonly supported:boolean
  private installing=false
  constructor(private readonly busy:()=>boolean){
    let config:string|undefined
    if(app.isPackaged){try{config=readFileSync(join(process.resourcesPath,'app-update.yml'),'utf8')}catch{/* no update configuration */}}
    const policy=updatePolicy(app.isPackaged,!!process.env.PORTABLE_EXECUTABLE_DIR,process.platform,config)
    this.supported=policy.supported
    this.status={state:'idle',canInstall:policy.canInstall,publisherConfigured:policy.publisherConfigured}
    autoUpdater.autoDownload=false
    autoUpdater.autoInstallOnAppQuit=policy.canInstall&&policy.publisherConfigured
    autoUpdater.allowPrerelease=false
    autoUpdater.allowDowngrade=false
    autoUpdater.disableWebInstaller=true
    // Keep the public feed fixed and leave all electron-updater integrity and publisher checks intact.
    autoUpdater.setFeedURL({provider:'github',owner:'jc68124',repo:'website-comparison-runner',private:false})
    autoUpdater.on('update-available',info=>{this.status={...this.status,state:'available',version:info.version,percent:undefined,message:undefined}})
    autoUpdater.on('update-not-available',info=>{this.status={...this.status,state:'current',version:info.version,percent:undefined,message:undefined}})
    autoUpdater.on('download-progress',info=>{this.status={...this.status,state:'downloading',percent:info.percent}})
    autoUpdater.on('update-downloaded',info=>{this.status={...this.status,state:'downloaded',version:info.version,percent:100,message:undefined}})
    autoUpdater.on('error',()=>{this.status={...this.status,state:'error',message:'The update could not be completed. Try again or open GitHub Releases.'}})
  }
  snapshot(){return this.status}
  async openReleases(){await shell.openExternal(releases)}
  async check():Promise<UpdateStatus>{
    if(!this.supported||!this.status.canInstall){this.status={...this.status,state:'unsupported',message:this.supported?'Update configuration is missing. Install an official release.':'In-app updates require an installed Windows build.'};return this.status}
    if(['checking','downloading','downloaded'].includes(this.status.state))return this.status
    this.status={...this.status,state:'checking',message:undefined,percent:undefined,version:undefined}
    try{
      const result=await autoUpdater.checkForUpdates()
      if(!result&&this.status.state==='checking')this.status={...this.status,state:'unsupported',message:'No update feed configured.'}
      if(this.snapshot().state==='available')await this.download()
    }catch{this.status={...this.status,state:'error',message:'The update could not be checked or downloaded. Try again or open GitHub Releases.'}}
    return this.status
  }
  async download(){
    if(!this.status.canInstall||this.status.state!=='available')return
    this.status={...this.status,state:'downloading',percent:0,message:undefined}
    try{await autoUpdater.downloadUpdate()}catch{this.status={...this.status,state:'error',message:'Update download failed. Try again.'};throw new Error('Update download failed')}
  }
  beforeQuit(){
    // Do not apply an update while captures or browser operations are running.
    if(this.busy()||this.status.state!=='downloaded'||!this.status.publisherConfigured)autoUpdater.autoInstallOnAppQuit=false
  }
  async install(){
    if(this.installing)return
    if(this.busy())throw new Error('Finish the active comparison or browser operation first')
    if(!this.status.canInstall||this.status.state!=='downloaded')throw new Error('No downloaded update is ready')
    this.installing=true
    try{
      if(!this.status.publisherConfigured){
        const choice=await dialog.showMessageBox({type:'warning',title:'Install unsigned update?',message:'Install version '+this.status.version+' and restart?',detail:'The installer is downloaded from the official GitHub release and checked against its published checksum, but this build has no configured Windows signing publisher. This does not verify the publisher’s identity. Only continue if you trust this project.',buttons:['Cancel','Install and restart'],defaultId:0,cancelId:0,noLink:true})
        if(choice.response!==1)return
      }
      if(this.busy())throw new Error('Finish the active comparison or browser operation first')
      autoUpdater.quitAndInstall(false,true)
    }finally{this.installing=false}
  }
}
