import { contextBridge, ipcRenderer } from 'electron'
import type { DesktopApi } from '../../packages/core/src/index'
const api: DesktopApi = { appInfo: () => ipcRenderer.invoke('app:info'), capture: request => ipcRenderer.invoke('capture:page', request), compare: (a,b,tolerance) => ipcRenderer.invoke('capture:compare',a,b,tolerance), listCaptures:()=>ipcRenderer.invoke('capture:list'), loadCapture:id=>ipcRenderer.invoke('capture:load',id), startRun:(p,n)=>ipcRenderer.invoke('run:start',p,n),runState:()=>ipcRenderer.invoke('run:state'),cancelRun:()=>ipcRenderer.invoke('run:cancel'),discover:(url,limit)=>ipcRenderer.invoke('discover:paths',url,limit),exportReport:approved=>ipcRenderer.invoke('report:export',approved) }
contextBridge.exposeInMainWorld('desktop', api)
