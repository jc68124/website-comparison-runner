import {createContext,useContext,useEffect,useState,type ReactNode} from 'react'
import type {BrowserInventory} from '../../packages/core/src/browsers'
const Context=createContext<BrowserInventory|undefined>(undefined)
export function BrowserInventoryProvider({children}:{children:ReactNode}){
  const [inventory,setInventory]=useState<BrowserInventory>()
  useEffect(()=>{let alive=true,pending=false;async function poll(){if(pending)return;pending=true;try{const value=await window.desktop.browserInventory();if(alive)setInventory(value)}catch{/* retry on next poll */}finally{pending=false}}void poll();const timer=setInterval(()=>void poll(),700);return()=>{alive=false;clearInterval(timer)}},[])
  return <Context.Provider value={inventory}>{children}</Context.Provider>
}
export const useBrowserInventory=()=>useContext(Context)
