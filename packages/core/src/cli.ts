import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {randomUUID} from 'node:crypto'
import {parseArgs} from 'node:util'
import {capturePage} from './capture'
import {hasHttpFailure,hasNavigationWarnings} from './navigation'
import {compareCaptures} from './visual'
import {planProfile,isMatrixRun,type Profile,type RunState} from './profiles'
import {buildReport} from './report'
async function main(){
  const args=parseArgs({options:{profile:{type:'string'},out:{type:'string',default:'comparison-results'},'max-diff':{type:'string',default:'0'},'fail-dom':{type:'boolean',default:false},help:{type:'boolean',short:'h'}},strict:true})
  if(args.values.help){console.log('pnpm cli --profile profile.json [--out results] [--max-diff 0.01] [--fail-dom]');return}
  if(!args.values.profile)throw new Error('--profile is required')
  const maxDiff=Number(args.values['max-diff']);if(!Number.isFinite(maxDiff)||maxDiff<0||maxDiff>1)throw new Error('--max-diff must be between 0 and 1')
  process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('.playwright')
  const profile=JSON.parse(await readFile(args.values.profile,'utf8')) as Profile
  const cases=planProfile(profile)
  if(cases.some(c=>c.reference.authProfileId||c.targets.some(t=>t.authProfileId)))throw new Error('Authentication profiles require the desktop application. CLI session loading is not supported.')
  const id=randomUUID(),out=join(resolve(args.values.out!),id)
  await mkdir(out,{recursive:true})
  const state:RunState={id,browserMatrixEnabled:isMatrixRun(profile),status:'running',total:cases.reduce((n,c)=>n+c.targets.length,0),completed:0,results:[]}
  let failed=false
  const save=async(shot:Awaited<ReturnType<typeof capturePage>>)=>{await writeFile(join(out,shot.manifest.id+'.png'),Buffer.from(shot.screenshot,'base64'));await writeFile(join(out,shot.manifest.id+'.json'),JSON.stringify({...shot,screenshot:undefined},null,2))}
  for(const item of cases){
    let a
    try{a=await capturePage(item.reference);await save(a)}catch(e){failed=true;for(const t of item.targets){state.results.push({label:item.label,authMode:item.authMode,target:t.url,referenceBrowser:item.reference.browser??'chromium',targetBrowser:t.browser??'chromium',error:String(e)});state.completed++}continue}
    for(const t of item.targets){
      try{const b=await capturePage(t);await save(b);const c=compareCaptures(a,b,profile.tolerance)
        await writeFile(join(out,b.manifest.id+'.diff.png'),Buffer.from(c.visual.diff,'base64'))
        state.results.push({label:item.label,authMode:item.authMode,target:t.url,referenceBrowser:item.reference.browser??'chromium',targetBrowser:t.browser??'chromium',referenceId:a.manifest.id,targetId:b.manifest.id,comparison:{...c,visual:{...c.visual,diff:'',mask:undefined}}})
        if(hasNavigationWarnings(c))console.warn('Navigation warning: '+item.label+' → '+t.url+' · '+[...c.navigationWarnings!.reference.map(i=>'Reference: '+i.message),...c.navigationWarnings!.target.map(i=>'Target: '+i.message)].join('; '))
        if(hasHttpFailure(c)||c.visual.ratio>maxDiff||(args.values['fail-dom']&&c.dom.length>0))failed=true
      }catch(e){failed=true;state.results.push({label:item.label,authMode:item.authMode,target:t.url,referenceBrowser:item.reference.browser??'chromium',targetBrowser:t.browser??'chromium',error:String(e)})}
      state.completed++;console.log(state.completed+'/'+state.total+' '+item.label)
    }
  }
  state.status='completed';await writeFile(join(out,'results.json'),JSON.stringify(state,null,2));await writeFile(join(out,'index.html'),buildReport(state));console.log(out)
  process.exitCode=failed?1:0
}
void main().catch(e=>{console.error(e instanceof Error?e.message:String(e));process.exitCode=2})
