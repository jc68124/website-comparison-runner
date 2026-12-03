import {browserLabels,readyBrowsers,type BrowserId} from '../../packages/core/src/browsers'
import {useBrowserInventory} from './BrowserInventory'
export function BrowserSelect({label,value,onChange}:{label:string;value:BrowserId|undefined;onChange:(id:BrowserId)=>void}){
  const inventory=useBrowserInventory(),ready=readyBrowsers(inventory)
  const checking=!inventory||inventory.operation?.kind==='refresh'
  const missing=value!==undefined&&!ready.includes(value)
  return <label className="field-label">{label}<select disabled={checking||!!inventory?.operation||!ready.length} value={value??''} onChange={e=>onChange(e.target.value as BrowserId)}>
    {missing&&<option value={value} disabled>{browserLabels[value]} · {checking?'Checking…':'Unavailable'}</option>}
    {!value&&<option value="" disabled>{checking?'Checking browsers…':ready.length?'Select browser':'No available browsers'}</option>}
    {ready.map(id=><option key={id} value={id}>{browserLabels[id]}</option>)}
  </select>{!checking&&missing&&<span className="block mt-1 text-xs text-amber-200">Select an available browser or check Settings → Browsers.</span>}</label>
}
