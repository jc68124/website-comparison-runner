import {build} from 'esbuild'
import {spawnSync} from 'node:child_process'
import {mkdtemp,rm} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {bundleOptions} from './bundle-options.mjs'
const dir=await mkdtemp(resolve('.bundle-test-'))
try{
  await build({...bundleOptions,external:[],entryPoints:['src/main/comparison-worker.ts'],outfile:join(dir,'comparison-worker.cjs')})
  const outfile=join(dir,'rerun.cjs')
  await build({...bundleOptions,entryPoints:['scripts/test-selective-rerun.ts'],outfile})
  const result=spawnSync(process.execPath,[outfile],{stdio:'inherit',timeout:120000})
  if(result.error)throw result.error
  if(result.status!==0)throw new Error('Selective rerun integration failed')
}finally{await rm(dir,{recursive:true,force:true})}
