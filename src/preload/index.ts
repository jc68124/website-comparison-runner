import { contextBridge, ipcRenderer } from 'electron'
import type { DesktopApi } from '../../packages/core/src/index'
const api: DesktopApi = { appInfo: () => ipcRenderer.invoke('app:info') }
contextBridge.exposeInMainWorld('desktop', api)
