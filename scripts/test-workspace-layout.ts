import assert from 'node:assert/strict'
import type {Browser} from 'playwright'
export async function testWorkspaceLayout(browser:Browser,url:string){
 const page=await browser.newPage({viewport:{width:1920,height:760}})
 try{
  await page.addInitScript({content:`
   const auth=[{id:'11111111-1111-4111-8111-111111111111',name:'Short profile',origins:['https://example.test'],loginUrl:'https://example.test/login',verifyUrl:'https://example.test/account',expectedUrl:'https://example.test/account',selector:'#logout',revision:1,updatedAt:1,hasSession:false,cookieCount:0},{id:'22222222-2222-4222-8222-222222222222',name:'Long profile',origins:['https://example.test','https://another.example.test'],loginUrl:'https://example.test/login',verifyUrl:'https://example.test/account',expectedUrl:'https://example.test/account',selector:'#logout',revision:2,updatedAt:1,hasSession:true,cookieCount:12,checkedAt:1,verified:true}];
   Object.defineProperty(window,'desktop',{value:{
    appInfo:async()=>({version:'test',platform:'win32',portable:false,distribution:'development',dataDirectory:'test'}),
    updateStatus:async()=>({state:'idle',canInstall:false,publisherConfigured:false}),
    browserInventory:async()=>({directory:'test',entries:[{id:'chromium',state:'ready'}]}),
    listAuthProfiles:async()=>auth,runState:async()=>null
   }})
  `})
  await page.goto(url)
  const main=page.locator('main.workspace-main')
  const nav=page.getByRole('navigation',{name:'Workspace'})
  await nav.getByRole('button',{name:'Authentication profiles',exact:true}).click()
  await page.getByRole('button',{name:/Short profile/}).waitFor()
  const initial=await main.boundingBox()
  assert.ok(initial&&initial.width>1850&&initial.x===0)
  const width=async()=>{const b=await main.boundingBox();return {x:b?.x,width:b?.width}}
  const expected=await width()
  const column=page.locator('.authentication-grid > :last-child')
  const positions=async()=>{const b=await column.boundingBox();return {x:b?.x,width:b?.width}}
  const before=await positions()
  await page.getByRole('button',{name:/Short profile/}).click()
  assert.deepEqual(await width(),expected);assert.deepEqual(await positions(),before)
  await page.getByRole('button',{name:/Long profile/}).click()
  assert.deepEqual(await width(),expected);assert.deepEqual(await positions(),before)
  await page.getByText('Import cookies / Playwright storage state',{exact:true}).click()
  assert.deepEqual(await width(),expected);assert.deepEqual(await positions(),before)
  await nav.getByRole('button',{name:'URL collections',exact:true}).click()
  assert.deepEqual(await width(),expected)
  await page.getByRole('button',{name:'Create collection',exact:true}).click()
  assert.deepEqual(await width(),expected)
  console.log('Workspace remains full width across authentication profiles, expanded session import, collection list and editor')
  // Configure both variants without manually adding individual URL overrides.
  await page.getByLabel('Reference URL 1',{exact:true}).fill('https://example.test/account')
  await page.getByLabel('Target URL 1.1',{exact:true}).fill('https://another.example.test/account')
  await page.getByLabel('Reference URL 2',{exact:true}).fill('https://example.test/contact')
  await page.getByLabel('Target URL 2.1',{exact:true}).fill('https://another.example.test/contact')
  await page.getByText('Authentication · None',{exact:true}).click()
  const refSelect=page.getByRole('combobox',{name:'Reference authentication',exact:true})
  const targetSelect=page.getByRole('combobox',{name:'Target authentication',exact:true})
  const id='22222222-2222-4222-8222-222222222222'
  await refSelect.selectOption(id)
  await targetSelect.selectOption(id)
  const a=page.locator('[data-page-auth="https://example.test/account"]'),b=page.locator('[data-page-auth="https://example.test/contact"]')
  const withAuth=(row:typeof a)=>row.getByRole('checkbox',{name:/^With auth:/})
  const withoutAuth=(row:typeof a)=>row.getByRole('checkbox',{name:/^Without auth:/})
  await a.waitFor()
  assert.equal(await withAuth(a).isChecked(),true)
  assert.equal(await withoutAuth(a).isChecked(),false)
  await withoutAuth(a).check()
  assert.equal(await withAuth(a).isChecked(),true)
  assert.equal(await withoutAuth(a).isChecked(),true)
  await page.getByRole('button',{name:'All both',exact:true}).click()
  assert.equal(await withAuth(b).isChecked(),true)
  assert.equal(await withoutAuth(b).isChecked(),true)
  await withAuth(b).uncheck()
  assert.equal(await withoutAuth(b).isChecked(),true)
  assert.equal(await withoutAuth(b).isDisabled(),true)
  await page.getByRole('button',{name:'Save collection',exact:true}).click()
  const saved=page.locator('[data-collection-row="New collection"]')
  await saved.waitFor()
  const config=await page.evaluate(()=>JSON.parse(localStorage.getItem('profiles')??'[]')[0])
  assert.deepEqual(config.authentication.pageModes,[{url:'https://example.test/account',mode:'both'},{url:'https://example.test/contact',mode:'anonymous'}])
  assert.ok((await saved.innerText()).includes('3'))
  await saved.getByRole('button',{name:'Edit',exact:true}).click()
  await a.waitFor()
  assert.equal(await withAuth(a).isChecked(),true)
  assert.equal(await withoutAuth(a).isChecked(),true)
  assert.equal(await withAuth(b).isChecked(),false)
  assert.equal(await withoutAuth(b).isChecked(),true)
  await page.getByRole('button',{name:'Shared page paths',exact:true}).click()
  const shared=page.locator('[data-page-auth="https://example.test/account"]')
  await shared.getByRole('checkbox',{name:'With auth: /account',exact:true}).waitFor()
  assert.equal(await shared.getByRole('checkbox',{name:'Without auth: /account',exact:true}).isChecked(),true)
  await page.getByRole('button',{name:'All without auth',exact:true}).click()
  assert.equal(await shared.getByRole('checkbox',{name:'With auth: /account',exact:true}).isChecked(),false)
  console.log('Page auth checkboxes, bulk actions, saved choices and mode conversion verified')
 }finally{await page.close()}
}
