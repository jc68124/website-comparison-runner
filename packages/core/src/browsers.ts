export const browserIds=['chromium','chrome','edge','firefox','webkit'] as const
export type BrowserId=typeof browserIds[number]
export type ManagedBrowserId='chromium'|'firefox'|'webkit'
export const browserLabels:Record<BrowserId,string>={chromium:'Chromium',chrome:'Google Chrome',edge:'Microsoft Edge',firefox:'Firefox',webkit:'WebKit'}
export function validateBrowser(value:unknown):BrowserId{
  if(typeof value!=='string'||!browserIds.includes(value as BrowserId))throw new Error('Unsupported browser')
  return value as BrowserId
}
export function managedBrowser(value:unknown):ManagedBrowserId{
  const id=validateBrowser(value)
  if(id==='chrome'||id==='edge')throw new Error('System browsers are managed by the operating system')
  return id
}
export interface BrowserEntry {id:BrowserId;state:'unknown'|'ready'|'unavailable';version?:string;message?:string}
export interface BrowserInventory {entries:BrowserEntry[];directory:string;operation?:{id?:BrowserId;kind:'refresh'|'install'|'remove';message:string}}
