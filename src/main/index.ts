import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import { discoverPaths } from '../../packages/core/src/discovery'
import { writeFile } from 'node:fs/promises'
import { buildReport } from '../../packages/core/src/report'
import { resultKey, planProfile } from '../../packages/core/src/profiles'
import { BrowserManager } from './browser-manager'
import { distribution } from '../../packages/core/src/presentation'
import { UpdateManager } from './updates'
import { RunManager } from './run-manager'
import type { Profile } from '../../packages/core/src/profiles'
import { CaptureStore } from './capture-store'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ComparisonPool } from './comparison-pool'
import { capturePage } from '../../packages/core/src/capture'
import { validateCaptureRequest, preferredBrowser, browsersReady } from '../../packages/core/src/index'
import type { AppInfo } from '../../packages/core/src/index'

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
const runs = new RunManager(store)
let capturing = false
let comparing = 0
const comparisons=new ComparisonPool(1)
const updates=new UpdateManager(()=>capturing||comparing>0||runs.active||browsers.active)
ipcMain.handle('capture:page', async (event, request: unknown) => {
  if (event.sender !== mainWindow?.webContents || event.senderFrame?.url !== trustedUrl) throw new Error('Untrusted IPC sender')
  if (capturing || comparing>0 || runs.active || browsers.active) throw new Error('Capture already running')
  capturing = true
  try { const validated=validateCaptureRequest(request);const browser=validated.browser??preferredBrowser(browsers.snapshot());if(!browsersReady(browsers.snapshot(),[browser]))throw new Error('Selected browser is not ready. Check Settings → Browsers.');const result = await capturePage({...validated,browser}); await store.save(result); return result } finally { capturing = false }
})
ipcMain.handle('capture:compare', async (event, a: unknown, b: unknown, tolerance: unknown) => {
  if (event.sender !== mainWindow?.webContents || event.senderFrame?.url !== trustedUrl) throw new Error('Untrusted IPC sender')
  if(typeof a !== 'string' || typeof b !== 'string' || typeof tolerance !== 'number') throw new Error('Invalid comparison request')
  if(runs.active||capturing||comparing>0||browsers.active)throw new Error('Finish the active comparison first')
  comparing++
  try{const [reference,target]=await Promise.all([store.load(a),store.load(b)]);return await comparisons.compare(reference,target,tolerance,true)}finally{comparing--}
})
ipcMain.handle('capture:list',event=>{if(event.sender!==mainWindow?.webContents||event.senderFrame?.url!==trustedUrl)throw new Error('Untrusted IPC sender');return store.list()})
ipcMain.handle('capture:load',(event,id:unknown)=>{if(event.sender!==mainWindow?.webContents||event.senderFrame?.url!==trustedUrl)throw new Error('Untrusted IPC sender');return store.load(id)})
function trusted(event:Electron.IpcMainInvokeEvent){if(event.sender!==mainWindow?.webContents||event.senderFrame?.url!==trustedUrl)throw new Error('Untrusted IPC sender')}
function browserIdle(){if(capturing||comparing>0||runs.active||browsers.active)throw new Error('Finish the active capture or browser operation first')}
ipcMain.handle('browsers:inventory',event=>{trusted(event);return browsers.snapshot()})
ipcMain.handle('browsers:refresh',async event=>{trusted(event);browserIdle();await browsers.refresh();return browsers.snapshot()})
ipcMain.handle('browsers:install',(event,id:unknown)=>{trusted(event);browserIdle();return browsers.install(id)})
ipcMain.handle('browsers:remove',(event,id:unknown)=>{trusted(event);browserIdle();return browsers.remove(id)})
ipcMain.handle('run:start',(event,p:Profile,n:number)=>{trusted(event);if(capturing||comparing>0||browsers.active)throw new Error('Capture already running');const inventory=browsers.snapshot();const selected=p.browserPairs===undefined?preferredBrowser(inventory):undefined;const profile=p.browserPairs===undefined&&selected?{...p,browserPairs:[{reference:selected,target:selected}]}:p;const cases=planProfile(profile);if(!browsersReady(inventory,cases.flatMap(c=>[c.reference.browser??'chromium',...c.targets.map(t=>t.browser??'chromium')])))throw new Error('A selected browser is not ready. Check Settings → Browsers.');return runs.start(profile,n)})
ipcMain.handle('run:state',event=>{trusted(event);return runs.snapshot()})
ipcMain.handle('run:cancel',event=>{trusted(event);runs.cancel()})
ipcMain.handle('discover:paths',async(event,url:string,limit:number,requested?:unknown)=>{trusted(event);if(runs.active||capturing||browsers.active)throw new Error('Capture already running');capturing=true;try{const browser=requested===undefined?preferredBrowser(browsers.snapshot()):validateCaptureRequest({url,viewport:{width:1280,height:800},fullPage:false,browser:requested}).browser;if(!browser||!browsersReady(browsers.snapshot(),[browser]))throw new Error('Select an available browser for discovery');return await discoverPaths(url,limit,browser)}finally{capturing=false}})
ipcMain.handle('report:export',async(event,approved:unknown)=>{
  trusted(event)
  const state=runs.snapshot()
  if(!state||state.status==='running'||!Array.isArray(approved)||approved.some(x=>typeof x!=='string'))throw new Error('No completed run or invalid approvals')
  const allowed=new Set(state.results.filter(r=>r.comparison).map(resultKey))
  const selected=new Set<string>(approved.filter(x=>allowed.has(x)))
  if(!mainWindow)return false
  const choice=await dialog.showSaveDialog(mainWindow,{defaultPath:'website-comparison-'+state.id+'.html',filters:[{name:'HTML report',extensions:['html']}]})
  if(choice.canceled||!choice.filePath)return false
  await writeFile(choice.filePath,buildReport(state,selected),'utf8')
  return true
})
ipcMain.handle('updates:check',event=>{trusted(event);return updates.check()})
ipcMain.handle('updates:state',event=>{trusted(event);return updates.snapshot()})
ipcMain.handle('updates:releases',event=>{trusted(event);return updates.openReleases()})
ipcMain.handle('updates:download',event=>{trusted(event);return updates.download()})
ipcMain.handle('updates:install',event=>{trusted(event);return updates.install()})
app.on('before-quit',()=>{updates.beforeQuit();runs.cancel();browsers.cancel();void comparisons.close()})
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => { if (mainWindow?.isMinimized()) mainWindow.restore(); mainWindow?.focus() })
  void app.whenReady().then(()=>{void browsers.refresh().catch(error=>console.error('Startup browser check failed',error));createWindow();void updates.check();const timer=setInterval(()=>void updates.check(),4*60*60*1000);timer.unref()})
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
  app.on('activate', () => { if (!mainWindow) createWindow() })
}
