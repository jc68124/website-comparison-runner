import type {AppInfo,UpdateStatus,DomChange} from './index'
import type {RunState} from './profiles'
export function distribution(packaged:boolean,portable:boolean):AppInfo['distribution']{return portable?'portable':packaged?'installed':'development'}
export const distributionLabels:Record<AppInfo['distribution'],string>={portable:'Portable',installed:'Installed',development:'Development'}
export const platformLabels:Record<string,string>={win32:'Windows',darwin:'macOS',linux:'Linux'}
export const runStatusLabels:Record<RunState['status'],string>={running:'Running',completed:'Completed',cancelled:'Cancelled',failed:'Failed'}
export const domKindLabels:Record<DomChange['kind'],string>={added:'Added',removed:'Removed',changed:'Changed'}
export const updateStatusLabels:Record<UpdateStatus['state'],string>={idle:'Ready to check for updates',checking:'Checking for updates…',current:'Up to date',available:'Update available',downloading:'Downloading update',downloaded:'Update ready to install',error:'Update failed',unsupported:'Updates unavailable'}
