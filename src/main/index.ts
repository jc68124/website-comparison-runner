import {AuthManager} from './auth-manager'
import {validateAssignments,type AuthLoginRequest,type AuthConfig} from '../../packages/core/src/auth'
import {randomUUID} from 'node:crypto'
import { app, BrowserWindow, ipcMain, dialog, clipboard } from 'electron'
import { discoverPaths } from '../../packages/core/src/discovery'
import { writeFile } from 'node:fs/promises'
import {serializeCollections} from '../../packages/core/src/collection-config'
import { buildReport } from '../../packages/core/src/report'
import {planRerun,verifyReference,type RerunRequest} from '../../packages/core/src/rerun'
import { resultKey, planProfile } from '../../packages/core/src/profiles'
import { BrowserManager } from './browser-manager'
import { distribution } from '../../packages/core/src/presentation'
import { UpdateManager } from './updates'
import { RunManager } from './run-manager'
import type { Profile } from '../../packages/core/src/profiles'
import { HistoryStore } from './history-store'
import { summaryResult,type HistoryRecord,type QuickSettings } from '../../packages/core/src/history'
import { CaptureStore } from './capture-store'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ComparisonPool } from './comparison-pool'
import { capturePage } from '../../packages/core/src/capture'
import { validateCaptureRequest, preferredBrowser, browsersReady } from '../../packages/core/src/index'
import type { AppInfo,CaptureResult } from '../../packages/core/src/index'

const portable = !!process.env.PORTABLE_EXECUTABLE_DIR
if (portable) {
  const path = resolve(process.env.PORTABLE_EXECUTABLE_DIR!, 'website-comparison-runner-data')
  mkdirSync(path,{recursive:true})
  app.setPath('userData',path)
}
const browserDirectory=app.isPackaged?join(app.getPath('userData'),'browsers'):resolve('.playwright')
process.env.PLAYWRIGHT_BROWSERS_PATH=browserDirectory
const browsers=new BrowserManager(browserDirectory)
const rendererFile = join(__dirname, 'renderer', 'index.html')
const trustedUrl = !app.isPackaged && process.env.WCR_DEV_URL === 'http://127.0.0.1:5173'
  ? 'http://127.0.0.1:5173/' : pathToFileURL(rendererFile).href
let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280, height: 820, minWidth: 850, minHeight: 580, show: false, backgroundColor: '#09090b',
    title: 'Website Comparison Runner',
    webPreferences: { preload: join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true }
  })
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  mainWindow.webContents.on('will-navigate', event => event.preventDefault())
  mainWindow.webContents.on('will-attach-webview', event => event.preventDefault())
  mainWindow.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  mainWindow.once('ready-to-show', () => { mainWindow?.maximize(); mainWindow?.show() })
  mainWindow.on('closed', () => { mainWindow = null })
  void mainWindow.loadURL(trustedUrl)
}
ipcMain.handle('app:info', (event): AppInfo => {
  if (event.sender !== mainWindow?.webContents || event.senderFrame?.url !== trustedUrl) throw new Error('Untrusted IPC sender')
  return { version: app.getVersion(), platform: process.platform, portable, distribution:distribution(app.isPackaged,portable), dataDirectory: app.getPath('userData') }
})
const store = new CaptureStore(join(app.getPath('userData'),'snapshots'))
const history=new HistoryStore(join(app.getPath('userData'),'history'))
const authentication=new AuthManager(join(app.getPath('userData'),'authentication'))
const runs = new RunManager(store,history,app.getVersion())
let capturing = false
let comparing = 0
const comparisons=new ComparisonPool(1)
const updates=new UpdateManager(()=>capturing||comparing>0||runs.active||browsers.active||authentication.active)
let quickStage=''
ipcMain.handle('quick:stage',event=>{trusted(event);return quickStage})
ipcMain.handle('quick:run',async(event,input:QuickSettings)=>{
  trusted(event);browserIdle()
  const referenceRequest=validateCaptureRequest(input?.reference),targetRequest=validateCaptureRequest(input?.target)
  const tolerance=input?.tolerance
  if(!Number.isFinite(tolerance)||tolerance<0||tolerance>1)throw new Error('Invalid colour tolerance')
  const inventory=browsers.snapshot()
  const referenceBrowser=referenceRequest.browser??preferredBrowser(inventory),targetBrowser=targetRequest.browser??preferredBrowser(inventory)
  if(!browsersReady(inventory,[referenceBrowser,targetBrowser]))throw new Error('Select available browsers in Settings.')
  const quick={reference:{...referenceRequest,browser:referenceBrowser},target:{...targetRequest,browser:targetBrowser},tolerance}
  const id=randomUUID(),startedAt=Date.now()
  const record:HistoryRecord={schema:1,kind:'quick',name:referenceRequest.url,createdAt:startedAt,applicationVersion:app.getVersion(),quick,approved:[],state:{id,startedAt,tolerance,status:'running',total:1,completed:0,results:[]}}
  let reference:CaptureResult|undefined,target:CaptureResult|undefined
  capturing=true
  const row=()=>({label:referenceRequest.url,target:targetRequest.url,referenceBrowser,targetBrowser,referenceId:reference?.manifest.id,targetId:target?.manifest.id,referenceAuthentication:reference?.manifest.authentication,targetAuthentication:target?.manifest.authentication})
  try{
    await history.save(record)
    quickStage='Verifying authentication…';const auth=await authentication.prepare([quick.reference,quick.target])
    quickStage='Capturing reference…';reference=await capturePage(quick.reference,undefined,auth);await store.save(reference)
    quickStage='Capturing target…';target=await capturePage(quick.target,undefined,auth);await store.save(target)
    quickStage='Comparing captures…'
    const result=await comparisons.compare(reference,target,tolerance,true)
    record.state.results=[summaryResult({...row(),comparison:result})];record.state.completed=1;record.state.status='completed'
    return {reference,target,result}
  }catch(error){record.state.status='failed';record.state.completed=1;record.state.results=[{...row(),error:error instanceof Error?error.message:String(error)}];throw error}
  finally{record.state.finishedAt=Date.now();try{await history.save(record)}finally{capturing=false;quickStage=''}}
})
ipcMain.handle('history:list',event=>{trusted(event);return history.list()})
ipcMain.handle('history:load',(event,id:unknown)=>{trusted(event);return history.load(id)})
ipcMain.handle('history:delete',(event,id:unknown)=>{trusted(event);if(runs.active||capturing)throw new Error('Finish the active run first');return history.remove(id)})
ipcMain.handle('history:approve',(event,id:unknown,keys:unknown)=>{trusted(event);return history.approve(id,keys)})
ipcMain.handle('history:decide',(event,id:unknown,key:unknown,decision:unknown)=>{trusted(event);return history.decide(id,key,decision)})
ipcMain.handle('history:review',(event,id:unknown,keys:unknown)=>{trusted(event);return history.review(id,keys)})
ipcMain.handle('run:rerun',async(event,input:RerunRequest)=>{
  trusted(event);browserIdle();capturing=true
  try{
    if(!input||typeof input.sourceRunId!=='string')throw new Error('Invalid rerun request')
    const record=await history.load(input.sourceRunId),settings=planRerun(record,input)
    const required=settings.plan.cases.flatMap(c=>[...(c.referenceId?[]:[c.reference.browser??'chromium']),...c.targets.map(t=>t.browser??'chromium')])
    if(!browsersReady(browsers.snapshot(),required))throw new Error('A required browser is unavailable. Check Settings → Browsers.')
    // Preflight every retained snapshot before starting any network capture.
    for(const c of settings.plan.cases)if(c.referenceId)verifyReference((await store.load(c.referenceId)).manifest,c.reference)
    const auth=await authentication.prepare(settings.plan.cases.flatMap(c=>[...(c.referenceId?[]:[c.reference]),...c.targets]))
    return runs.startRerun(settings,auth)
  }finally{capturing=false}
})
ipcMain.handle('collections:export',async(event,profiles:Profile[],single:boolean)=>{
  trusted(event);if(!mainWindow)throw new Error('Application window unavailable')
  const json=serializeCollections(profiles,single)
  const name=single?profiles[0].name.replace(/[^a-zA-Z0-9_-]+/g,'-').slice(0,80)||'collection':'website-collections'
  const choice=await dialog.showSaveDialog(mainWindow,{defaultPath:name+'.json',filters:[{name:'Collection JSON',extensions:['json']}]})
  if(choice.canceled||!choice.filePath)return false
  await writeFile(choice.filePath,json,'utf8');return true
})
ipcMain.handle('collections:copy',(event,profiles:Profile[],single:boolean)=>{trusted(event);clipboard.writeText(serializeCollections(profiles,single))})
ipcMain.handle('history:export',async(event,id:unknown)=>{trusted(event);const record=await history.load(id);return exportState(record.state,record.approved,record.reviewed)})
ipcMain.handle('capture:page', async (event, request: unknown) => {
  if (event.sender !== mainWindow?.webContents || event.senderFrame?.url !== trustedUrl) throw new Error('Untrusted IPC sender')
  if (capturing || comparing>0 || runs.active || browsers.active || authentication.active) throw new Error('Capture already running')
  capturing = true
  try { const validated=validateCaptureRequest(request);const browser=validated.browser??preferredBrowser(browsers.snapshot());if(!browsersReady(browsers.snapshot(),[browser]))throw new Error('Selected browser is not ready. Check Settings → Browsers.');const selected={...validated,browser};const auth=await authentication.prepare([selected]);const result = await capturePage(selected,undefined,auth); await store.save(result); return result } finally { capturing = false }
})
ipcMain.handle('capture:compare', async (event, a: unknown, b: unknown, tolerance: unknown) => {
  if (event.sender !== mainWindow?.webContents || event.senderFrame?.url !== trustedUrl) throw new Error('Untrusted IPC sender')
  if(typeof a !== 'string' || typeof b !== 'string' || typeof tolerance !== 'number') throw new Error('Invalid comparison request')
  if(runs.active||capturing||comparing>0||browsers.active||authentication.active)throw new Error('Finish the active comparison first')
  comparing++
  try{const [reference,target]=await Promise.all([store.load(a),store.load(b)]);return await comparisons.compare(reference,target,tolerance,true)}finally{comparing--}
})
ipcMain.handle('capture:list',event=>{if(event.sender!==mainWindow?.webContents||event.senderFrame?.url!==trustedUrl)throw new Error('Untrusted IPC sender');return store.list()})
ipcMain.handle('capture:load',(event,id:unknown)=>{if(event.sender!==mainWindow?.webContents||event.senderFrame?.url!==trustedUrl)throw new Error('Untrusted IPC sender');return store.load(id)})
function trusted(event:Electron.IpcMainInvokeEvent){if(event.sender!==mainWindow?.webContents||event.senderFrame?.url!==trustedUrl)throw new Error('Untrusted IPC sender')}
function browserIdle(){if(capturing||comparing>0||runs.active||browsers.active||authentication.active)throw new Error('Finish the active capture or browser operation first')}
ipcMain.handle('browsers:inventory',event=>{trusted(event);return browsers.snapshot()})
ipcMain.handle('browsers:refresh',async event=>{trusted(event);browserIdle();await browsers.refresh();return browsers.snapshot()})
ipcMain.handle('browsers:install',(event,id:unknown)=>{trusted(event);browserIdle();return browsers.install(id)})
ipcMain.handle('browsers:remove',(event,id:unknown)=>{trusted(event);browserIdle();return browsers.remove(id)})
ipcMain.handle('run:start',async(event,p:Profile,n:number)=>{
  trusted(event);browserIdle();capturing=true
  try{const inventory=browsers.snapshot(),selected=p.browserPairs===undefined?preferredBrowser(inventory):undefined
    const profile={...p,authentication:validateAssignments(p.authentication),...(p.browserPairs===undefined&&selected?{browserPairs:[{reference:selected,target:selected}]}:{})}
    const cases=planProfile(profile),requests=cases.flatMap(c=>[c.reference,...c.targets])
    if(!browsersReady(inventory,requests.map(r=>r.browser??'chromium')))throw new Error('A selected browser is not ready. Check Settings → Browsers.')
    const auth=await authentication.prepare(requests)
    return runs.start(profile,n,auth)
  }finally{capturing=false}
})
ipcMain.handle('auth:list',event=>{trusted(event);return authentication.store.list()})
async function authOperation<T>(action:()=>Promise<T>){browserIdle();capturing=true;try{return await action()}finally{capturing=false}}
ipcMain.handle('auth:save',(event,id:string|undefined,config:AuthConfig)=>{trusted(event);return authOperation(()=>authentication.store.save(id,config))})
ipcMain.handle('auth:import',(event,id:string,json:string)=>{trusted(event);return authOperation(()=>authentication.store.replace(id,json))})
ipcMain.handle('auth:delete',(event,id:string)=>{trusted(event);return authOperation(()=>authentication.store.remove(id))})
ipcMain.handle('auth:test',(event,input:AuthLoginRequest)=>{trusted(event);return authOperation(()=>authentication.test(input))})
ipcMain.handle('auth:begin',(event,input:AuthLoginRequest)=>{trusted(event);return authOperation(()=>authentication.begin(input))})
ipcMain.handle('auth:finish',async event=>{trusted(event);if(capturing)throw new Error('Authentication operation in progress');capturing=true;try{return await authentication.finish()}finally{capturing=false}})
ipcMain.handle('auth:cancel',async event=>{trusted(event);if(capturing)throw new Error('Authentication operation in progress');await authentication.cancel()})
ipcMain.handle('run:state',event=>{trusted(event);return runs.snapshot()})
ipcMain.handle('run:cancel',event=>{trusted(event);runs.cancel()})
ipcMain.handle('discover:paths',async(event,url:string,limit:number,requested?:unknown)=>{trusted(event);if(runs.active||capturing||browsers.active||authentication.active)throw new Error('Capture already running');capturing=true;try{const browser=requested===undefined?preferredBrowser(browsers.snapshot()):validateCaptureRequest({url,viewport:{width:1280,height:800},fullPage:false,browser:requested}).browser;if(!browser||!browsersReady(browsers.snapshot(),[browser]))throw new Error('Select an available browser for discovery');return await discoverPaths(url,limit,browser)}finally{capturing=false}})
async function exportState(state:import('../../packages/core/src/profiles').RunState|null,approved:unknown,reviewed:readonly string[]=[]){
  if(!state||state.status==='running'||!Array.isArray(approved)||approved.some(x=>typeof x!=='string'))throw new Error('No completed run or invalid approvals')
  const allowed=new Set(state.results.filter(r=>r.comparison).map(resultKey))
  const selected=new Set<string>(approved.filter(x=>allowed.has(x)))
  if(!mainWindow)return false
  const choice=await dialog.showSaveDialog(mainWindow,{defaultPath:'website-comparison-'+state.id+'.html',filters:[{name:'HTML report',extensions:['html']}]})
  if(choice.canceled||!choice.filePath)return false
  await writeFile(choice.filePath,buildReport(state,selected,new Set(reviewed.filter(k=>allowed.has(k)))),'utf8')
  return true
}
ipcMain.handle('report:export',async(event,approved:unknown)=>{trusted(event);const state=runs.snapshot();if(!state)throw new Error('No run');if(state.status==='running')throw new Error('Run is still active');if(state.historyError)return exportState(state,approved);const keys=await history.approve(state.id,approved);return exportState(state,keys,(await history.load(state.id)).reviewed)})
ipcMain.handle('updates:check',event=>{trusted(event);return updates.check()})
ipcMain.handle('updates:state',event=>{trusted(event);return updates.snapshot()})
ipcMain.handle('updates:releases',event=>{trusted(event);return updates.openReleases()})
ipcMain.handle('updates:download',event=>{trusted(event);return updates.download()})
ipcMain.handle('updates:install',event=>{trusted(event);return updates.install()})
app.on('before-quit',()=>{updates.beforeQuit();runs.cancel();browsers.cancel();void authentication.cancel();void comparisons.close()})
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => { if (mainWindow?.isMinimized()) mainWindow.restore(); mainWindow?.focus() })
  void app.whenReady().then(async()=>{await history.recover().catch(error=>console.error('History recovery failed',error));void browsers.refresh().catch(error=>console.error('Startup browser check failed',error));createWindow();void updates.check();const timer=setInterval(()=>void updates.check(),4*60*60*1000);timer.unref()})
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
  app.on('activate', () => { if (!mainWindow) createWindow() })
}
