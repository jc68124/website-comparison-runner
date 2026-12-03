import { contextBridge, ipcRenderer } from 'electron'
import type { DesktopApi } from '../../packages/core/src/index'
const api: DesktopApi = { appInfo: () => ipcRenderer.invoke('app:info'), capture: request => ipcRenderer.invoke('capture:page', request), compare: (a,b,tolerance) => ipcRenderer.invoke('capture:compare',a,b,tolerance) }
contextBridge.exposeInMainWorld('desktop', api)
