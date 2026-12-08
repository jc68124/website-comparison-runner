import assert from 'node:assert/strict'
import {resolve,extname,sep} from 'node:path'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {once} from 'node:events'
import {build} from 'vite'
import {testReviewUI} from './test-review-ui'
import {testWorkspaceLayout} from './test-workspace-layout'
process.env.PLAYWRIGHT_BROWSERS_PATH=resolve('.playwright')
async function main(){
  await build()
  const root=resolve('out/renderer')
  const {chromium}=await import('playwright')
  // Serve the exact built assets without Vite preview's base-path handling.
  const server=createServer(async(req,res)=>{
    try{
      const pathname=new URL(req.url??'/','http://127.0.0.1').pathname
      const path=resolve(root,'.'+(pathname==='/'?'/index.html':pathname))
      if(!path.startsWith(root+sep)){res.writeHead(403).end();return}
      const body=await readFile(path)
      const types:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'}
      res.writeHead(200,{'Content-Type':types[extname(path)]??'application/octet-stream'}).end(body)
    }catch{res.writeHead(404).end('Not found')}
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  let browser:Awaited<ReturnType<typeof chromium.launch>>|undefined
  try{
    browser=await chromium.launch({headless:true})
    const page=await browser.newPage()
    const errors:string[]=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error('Renderer exception:',e.stack??e.message)})
    page.on('console',m=>{if(m.type()==='error')console.error('Renderer console:',m.text());if(/same key|unique.*key|duplicate.*key/i.test(m.text()))errors.push(m.text())})
    page.on('requestfailed',r=>console.error('Renderer request failed:',r.url(),r.failure()?.errorText))
    page.on('response',r=>{if(r.status()>=400)console.error('Renderer HTTP error:',r.status(),r.url())})
    // A literal browser script avoids Node/tsx-generated helper references
    // (such as __name) inside serialized functions passed to Playwright.
    await page.addInitScript({content:`
      Object.defineProperty(window,'desktop',{value:{
        appInfo:async()=>({version:'test',platform:'win32',portable:false,distribution:'development',dataDirectory:'test'}),
        updateStatus:async()=>({state:'idle',canInstall:false,publisherConfigured:false}),
        browserInventory:async()=>({directory:'test',entries:[{id:'chromium',state:'ready'}]}),
        runState:async()=>null,
        listAuthProfiles:async()=>[],
        copyCollections:async(profiles,single)=>{window.copiedConfiguration=JSON.stringify(single?profiles[0]:profiles,null,2)+'\\n'},
        exportCollections:async()=>true
      }})
    `})
    const address=server.address()
    if(!address||typeof address==='string')throw new Error('No test server address')
    const response=await page.goto('http://127.0.0.1:'+address.port+'/')
    assert.equal(response?.status(),200)
    try{await page.locator('nav[aria-label="Workspace"]').waitFor({timeout:10000})}catch{
      throw new Error('Renderer did not start. Errors: '+JSON.stringify(errors)+'; body: '+(await page.locator('body').innerText()).slice(0,500))
    }
    await page.getByRole('navigation',{name:'Workspace'}).getByRole('button',{name:'URL collections',exact:true}).click()
    assert.equal(await page.locator('[data-url-pair-editor]').count(),0)
    const create=()=>page.getByRole('button',{name:'Create collection',exact:true}).click()
    const edit=()=>page.locator('[data-collection-row="New collection"]').getByRole('button',{name:'Edit',exact:true}).click()
    const back=()=>page.getByRole('button',{name:'← Collections',exact:true}).click()
    await create()
    const editor=page.locator('[data-url-pair-editor]')
    const rows=editor.locator('[data-url-pair-rows] > [data-url-pair-row]')
    async function verify(count:number){
      try{await page.waitForFunction(n=>document.querySelectorAll('[data-url-pair-editor]').length===1&&document.querySelectorAll('.url-pair-table').length===1&&document.querySelectorAll('[data-url-pair-rows]').length===1&&document.querySelectorAll('[data-url-pair-rows] > [data-url-pair-row]').length===n&&document.querySelectorAll('[data-url-pair-row]').length===n,count,{timeout:5000})}catch{
        throw new Error('Expected '+count+' rows in one editor; found '+await rows.count()+' rows, '+await editor.count()+' editors and '+await page.locator('.url-pair-table').count()+' tables.')
      }
      assert.equal(await page.getByText('Paste two URL lists',{exact:true}).count(),1)
      assert.equal(await rows.count(),count)
    }
    await verify(1)
    for(let i=1;i<=13;i++){
      const reference=page.getByLabel('Reference URL '+i,{exact:true})
      const target=page.getByLabel('Target URL '+i+'.1',{exact:true})
      if(i===1){
        await reference.pressSequentially('https://a.test/'+i)
        assert.equal(await reference.inputValue(),'https://a.test/'+i)
      }else await reference.fill('https://a.test/'+i)
      await verify(i)
      if(i===1){
        await target.pressSequentially('https://b.test/'+i)
        assert.equal(await target.inputValue(),'https://b.test/'+i)
        assert.equal(await target.evaluate(el=>document.activeElement===el),true)
      }else await target.fill('https://b.test/'+i)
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
    assert.equal(await editor.count(),0)
    await edit()
    await verify(14)
    console.log('Typed URLs, 13 consecutive pairs, extra target and save verified')
    // Match the reported workflow: create a fresh collection, type a pair,
    // switch directly to a saved collection without reloading the window,
    // then edit it. Repeat the switch to exercise sibling reconciliation.
    await back()
    for(let attempt=0;attempt<3;attempt++){
      await create()
      await verify(1)
      const ref=page.getByLabel('Reference URL 1',{exact:true})
      const target=page.getByLabel('Target URL 1.1',{exact:true})
      await ref.pressSequentially('www.draft.test')
      await target.pressSequentially('www.target.test')
      assert.equal(await target.inputValue(),'www.target.test')
      await verify(2)
      await page.getByRole('button',{name:'Save collection',exact:true}).click()
      await page.getByText('Row 1: Reference: Enter a valid HTTP(S) URL without credentials.',{exact:true}).waitFor()
      await verify(2)
      page.once('dialog',dialog=>dialog.accept())
      await back()
      await edit()
      await verify(14)
      assert.equal(await page.getByLabel('Reference URL 1',{exact:true}).inputValue(),'https://a.test/1')
      const nextReference=page.getByLabel('Reference URL 14',{exact:true})
      const nextTarget=page.getByLabel('Target URL 14.1',{exact:true})
      await nextReference.pressSequentially('https://a.test/14')
      await nextTarget.pressSequentially('https://b.test/14')
      assert.equal(await nextTarget.inputValue(),'https://b.test/14')
      await verify(15)
      await page.getByRole('button',{name:'Remove URL pair 14',exact:true}).click()
      await verify(14)
      await page.getByRole('button',{name:'Save collection',exact:true}).click()
      await page.getByText('Collection saved',{exact:true}).waitFor()
    }
    console.log('Repeated new/saved collection switches and typed entry verified')
    await page.reload()
    await page.getByRole('navigation',{name:'Workspace'}).getByRole('button',{name:'URL collections',exact:true}).click()
    assert.equal(await editor.count(),0)
    await edit()
    await verify(14)
    for(let i=1;i<=13;i++){
      assert.equal(await page.getByLabel('Reference URL '+i,{exact:true}).inputValue(),'https://a.test/'+i)
      assert.equal(await page.getByLabel('Target URL '+i+'.1',{exact:true}).inputValue(),'https://b.test/'+i)
    }
    assert.equal(await page.getByLabel('Target URL 1.2',{exact:true}).inputValue(),'https://c.test/1')
    console.log('Saved collection reopened with all URLs intact')
    await page.getByRole('button',{name:'Remove URL pair 13',exact:true}).click()
    await verify(13)
    assert.equal(await page.getByLabel('Reference URL 13',{exact:true}).inputValue(),'')
    await page.getByRole('button',{name:'Remove URL pair 4',exact:true}).click()
    await verify(12)
    assert.equal(await page.getByLabel('Reference URL 4',{exact:true}).inputValue(),'https://a.test/5')
    assert.equal(await page.getByLabel('Target URL 4.1',{exact:true}).inputValue(),'https://b.test/5')
    await page.getByLabel('Reference URL 12',{exact:true}).fill('https://a.test/new')
    await verify(12)
    await page.getByLabel('Target URL 12.1',{exact:true}).fill('https://b.test/new')
    await verify(13)
    await page.getByRole('button',{name:'Remove target 1.2',exact:true}).click()
    await verify(13)
    assert.equal(await page.getByLabel('Target URL 1.2',{exact:true}).count(),0)
    await page.getByRole('button',{name:'Save collection',exact:true}).click()
    await page.getByText('Collection saved',{exact:true}).waitFor()
    const revised=await page.evaluate(()=>JSON.parse(localStorage.getItem('profiles')??'[]'))
    assert.equal(revised[0].groups.length,12)
    assert.equal(revised[0].groups[3].reference,'https://a.test/5')
    assert.equal(revised[0].groups[11].reference,'https://a.test/new')
    assert.equal(revised[0].groups[0].targets.length,1)
    assert.equal(await editor.count(),0)
    await page.locator('[data-collection-row="New collection"]').getByRole('button',{name:'Export',exact:true}).click()
    const exportDialog=page.getByRole('dialog',{name:'Export collection JSON',exact:true})
    try{await exportDialog.waitFor({timeout:5000})}catch{throw new Error('Export dialog did not open. Renderer errors: '+JSON.stringify(errors)+'; body: '+(await page.locator('body').innerText()).slice(0,2000))}
    const config=page.locator('dialog.detail-dialog[open]').getByRole('textbox',{name:'Configuration JSON',exact:true})
    await config.waitFor({timeout:5000})
    const raw=JSON.parse(await config.inputValue())
    assert.equal(raw.groups.length,12)
    await page.getByRole('button',{name:'Copy JSON',exact:true}).click()
    await page.getByText('Copied to clipboard',{exact:true}).waitFor()
    assert.deepEqual(await page.evaluate(()=>JSON.parse((window as unknown as {copiedConfiguration:string}).copiedConfiguration)),raw)
    await page.getByRole('button',{name:'Close',exact:true}).click()
    await page.getByRole('button',{name:'Import JSON',exact:true}).click()
    await page.getByRole('dialog',{name:'Import collection JSON',exact:true}).waitFor({timeout:5000})
    await config.fill(JSON.stringify({...raw,groups:[{reference:'https://a.test/account?x=1',targets:['https://b.test/account?x=1']},{reference:'https://a.test/contact',targets:['https://b.test/contact']}],parallelPages:6}))
    await page.getByRole('button',{name:'Import collections',exact:true}).click()
    const imported=page.locator('[data-collection-row="New collection (2)"]')
    await imported.waitFor()
    await imported.getByRole('button',{name:'Edit',exact:true}).click()
    await page.getByRole('button',{name:'Shared page paths',exact:true}).click()
    assert.equal(await page.getByRole('button',{name:'Shared page paths',exact:true}).getAttribute('aria-pressed'),'true')
    const targets=page.getByRole('textbox',{name:'Target URLs (one per line)',exact:true})
    const paths=page.locator('[data-shared-path-row]')
    try{await targets.waitFor({timeout:5000});await paths.nth(1).waitFor({timeout:5000})}catch{throw new Error('Shared paths editor did not expose its fields. Body: '+(await page.locator('body').innerText()).slice(0,2000))}
    assert.equal(await page.getByLabel('Reference URL',{exact:true}).inputValue(),'https://a.test')
    assert.equal(await targets.inputValue(),'https://b.test')
    assert.equal(await paths.count(),3)
    assert.equal(await page.getByLabel('Page path 1',{exact:true}).inputValue(),'/account?x=1')
    assert.equal(await page.getByLabel('Page path 2',{exact:true}).inputValue(),'/contact')
    assert.equal(await page.getByLabel('Page path 3',{exact:true}).inputValue(),'')
    assert.equal(await page.getByLabel('Parallel pages',{exact:true}).inputValue(),'6')
    await page.getByRole('button',{name:'Save collection',exact:true}).click()
    await imported.waitFor()
    await imported.getByText('Shared page paths',{exact:true}).waitFor({timeout:5000})
    const records=await page.evaluate(()=>JSON.parse(localStorage.getItem('profiles')??'[]'))
    assert.equal(records[0].groups.length,12)
    assert.equal(records[1].mode,'paths')
    assert.equal(records[1].parallelPages,6)
    console.log('JSON export, clipboard, duplicate import and shared-path conversion verified')
    await page.getByRole('button',{name:'Import JSON',exact:true}).click()
    await page.getByRole('dialog',{name:'Import collection JSON',exact:true}).waitFor({timeout:5000})
    await config.fill(JSON.stringify([raw,{name:'invalid'}]))
    await page.getByRole('button',{name:'Import collections',exact:true}).click()
    await page.getByRole('alert').filter({hasText:'Collection 2:'}).waitFor()
    await page.getByRole('button',{name:'Close',exact:true}).click()
    assert.equal(await page.locator('[data-collection-row]').count(),2)
    assert.deepEqual(errors,[])
    console.log('URL editor and JSON import/export regression passed')
    await testReviewUI(browser,'http://127.0.0.1:'+address.port+'/')
    await testWorkspaceLayout(browser,'http://127.0.0.1:'+address.port+'/')
  }finally{await browser?.close();await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()))}
}
void main().catch(error=>{console.error(error);process.exitCode=1})
