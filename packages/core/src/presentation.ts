import type {AppInfo,UpdateStatus,DomChange} from './index'
import type {RunState} from './profiles'
export function distribution(packaged:boolean,portable:boolean):AppInfo['distribution']{return portable?'portable':packaged?'installed':'development'}
export const distributionLabels:Record<AppInfo['distribution'],string>={portable:'Portable',installed:'Installed',development:'Development'}
export const platformLabels:Record<string,string>={win32:'Windows',darwin:'macOS',linux:'Linux'}
export const runStatusLabels:Record<RunState['status'],string>={running:'Running',completed:'Completed',cancelled:'Cancelled',failed:'Failed'}
export const domKindLabels:Record<DomChange['kind'],string>={added:'Added',removed:'Removed',changed:'Changed'}
export const updateStatusLabels:Record<UpdateStatus['state'],string>={idle:'Ready to check for updates',checking:'Checking for updates…',current:'Up to date',available:'Update available',downloading:'Downloading update',downloaded:'Update ready to install',error:'Update failed',unsupported:'Updates unavailable'}

export const domCategoryLabels={attribute:'Attributes',text:'Text content',structure:'Structure',style:'Computed styles',layout:'Layout'} as const
export type DomCategory=keyof typeof domCategoryLabels
export function domCategory(field:string):DomCategory{
  if(field.startsWith('@'))return 'attribute'
  if(field==='text')return 'text'
  if(field.startsWith('css:'))return 'style'
  if(field.startsWith('layout:'))return 'layout'
  return 'structure'
}
const structureLabels=new Map([['element','Element'],['tag','Tag name'],['position','Element position'],['namespace','Namespace']])
export function domFieldLabel(field:string):string{
  switch(domCategory(field)){
    case 'attribute':return 'Attribute: '+field.slice(1)
    case 'text':return 'Text content'
    case 'style':return 'Computed style: '+field.slice(4)
    case 'layout':return 'Layout: '+field.slice(7)
    case 'structure':return 'Structure: '+(structureLabels.get(field)??field)
  }
}
