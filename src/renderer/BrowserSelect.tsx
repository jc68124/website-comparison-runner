import {useEffect,useState} from 'react'
import {browserIds,browserLabels,type BrowserId,type BrowserInventory} from '../../packages/core/src/browsers'
export function BrowserSelect({label,value,onChange}:{label:string;value:BrowserId;onChange:(id:BrowserId)=>void}){
  const [inventory,setInventory]=useState<BrowserInventory>()
  useEffect(()=>{let alive=true;void window.desktop.browserInventory().then(i=>{if(alive)setInventory(i)}).catch(()=>undefined);return()=>{alive=false}},[])
  return <label className="field-label">{label}<select value={value} onChange={e=>onChange(e.target.value as BrowserId)}>{browserIds.map(id=>{const state=inventory?.entries.find(e=>e.id===id)?.state;return <option key={id} value={id}>{browserLabels[id]}{state==='unavailable'?' · unavailable':state==='ready'?' · ready':''}</option>})}</select></label>
}
