import { app, BrowserWindow, ipcMain } from 'electron'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { AppInfo } from '../../packages/core/src/index'

const portable = !!process.env.PORTABLE_EXECUTABLE_DIR
if (portable) app.setPath('userData', resolve(process.env.PORTABLE_EXECUTABLE_DIR!, 'website-comparison-runner-data'))
const rendererFile = join(__dirname, 'renderer', 'index.html')
const trustedUrl = !app.isPackaged && process.env.WCR_DEV_URL === 'http://127.0.0.1:5173'
  ? 'http://127.0.0.1:5173/' : pathToFileURL(rendererFile).href
let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280, height: 820, minWidth: 850, minHeight: 580, show: false,
    title: 'Website Comparison Runner',
    webPreferences: { preload: join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true }
  })
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  mainWindow.webContents.on('will-navigate', event => event.preventDefault())
  mainWindow.webContents.on('will-attach-webview', event => event.preventDefault())
  mainWindow.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  mainWindow.once('ready-to-show', () => mainWindow?.show())
  mainWindow.on('closed', () => { mainWindow = null })
  void mainWindow.loadURL(trustedUrl)
}
ipcMain.handle('app:info', (event): AppInfo => {
  if (event.sender !== mainWindow?.webContents || event.senderFrame?.url !== trustedUrl) throw new Error('Untrusted IPC sender')
  return { version: app.getVersion(), platform: process.platform, portable, dataDirectory: app.getPath('userData') }
})
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => { if (mainWindow?.isMinimized()) mainWindow.restore(); mainWindow?.focus() })
  void app.whenReady().then(createWindow)
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
  app.on('activate', () => { if (!mainWindow) createWindow() })
}
