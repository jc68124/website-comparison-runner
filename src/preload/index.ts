import { contextBridge, ipcRenderer } from 'electron'
import type { DesktopApi } from '../../packages/core/src/index'
const api: DesktopApi = { appInfo: () => ipcRenderer.invoke('app:info'), capture: request => ipcRenderer.invoke('capture:page', request) }
contextBridge.exposeInMainWorld('desktop', api)
