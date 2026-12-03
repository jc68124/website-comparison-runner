import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {build,preview} from 'vite'
process.env.PLAYWRIGHT_BROWSERS_PATH=resolve('.playwright')
async function main(){
  await build()
  const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}})
  const {chromium}=await import('playwright')
  let browser:Awaited<ReturnType<typeof chromium.launch>>|undefined
  try{
    browser=await chromium.launch({headless:true})
    const page=await browser.newPage()
    const errors:string[]=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      Object.defineProperty(window,'desktop',{value:{
        appInfo:async()=>({version:'test',platform:'win32',distribution:'development',dataDirectory:'test'}),
        updateStatus:async()=>({state:'idle',canInstall:false}),
        browserInventory:async()=>({directory:'test',entries:[{id:'chromium',state:'ready'}]}),
        runState:async()=>null
      }})
    })
    const address=server.httpServer.address()
    if(!address||typeof address==='string')throw new Error('No preview address')
    await page.goto('http://127.0.0.1:'+address.port)
    await page.getByRole('button',{name:'URL collections',exact:true}).click()
    const editor=page.locator('[data-url-pair-editor]')
    const rows=editor.locator('tbody > tr')
    async function verify(count:number){
      await page.waitForFunction(n=>document.querySelectorAll('[data-url-pair-editor]').length===1&&document.querySelectorAll('.url-pair-table').length===1&&document.querySelectorAll('.url-pair-table > tbody > tr').length===n,count)
      assert.equal(await page.getByText('Paste two URL lists',{exact:true}).count(),1)
      assert.equal(await rows.count(),count)
    }
    await verify(1)
    for(let i=1;i<=13;i++){
      await page.getByLabel('Reference URL '+i,{exact:true}).fill('https://a.test/'+i)
      await verify(i)
      await page.getByLabel('Target URL '+i+'.1',{exact:true}).fill('https://b.test/'+i)
      await verify(i+1)
      assert.equal(await page.getByLabel('Reference URL '+(i+1),{exact:true}).inputValue(),'')
    }
    await page.getByRole('button',{name:'Add target to pair 1',exact:true}).click()
    await verify(14)
    await page.getByLabel('Target URL 1.2',{exact:true}).fill('https://c.test/1')
    await verify(14)
    await page.getByRole('button',{name:'Save collection',exact:true}).click()
    await page.getByText('Collection saved',{exact:true}).waitFor()
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('profiles')??'[]'))
    assert.equal(saved[0].groups.length,13)
    assert.equal(saved[0].groups[0].targets.length,2)
    await page.reload()
    await page.getByRole('button',{name:'URL collections',exact:true}).click()
    await page.getByLabel('Saved collection',{exact:true}).selectOption('New collection')
    await verify(14)
    await page.getByRole('button',{name:'Remove URL pair 13',exact:true}).click()
    await verify(13)
    assert.deepEqual(errors,[])
    console.log('URL editor UI regression passed')
  }finally{await browser?.close();await new Promise<void>((resolve,reject)=>server.httpServer.close(error=>error?reject(error):resolve()))}
}
void main().catch(error=>{console.error(error);process.exitCode=1})
