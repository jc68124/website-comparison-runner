import assert from 'node:assert/strict'
import type {Browser} from 'playwright'
export async function testWorkspaceLayout(browser:Browser,url:string){
 const page=await browser.newPage({viewport:{width:1920,height:760}})
 try{
  await page.addInitScript({content:`
   const auth=[{id:'1',name:'Short profile',origins:['https://example.test'],loginUrl:'https://example.test/login',verifyUrl:'https://example.test/account',expectedUrl:'https://example.test/account',selector:'#logout',revision:1,updatedAt:1,hasSession:false,cookieCount:0},{id:'2',name:'Long profile',origins:['https://example.test','https://another.example.test'],loginUrl:'https://example.test/login',verifyUrl:'https://example.test/account',expectedUrl:'https://example.test/account',selector:'#logout',revision:2,updatedAt:1,hasSession:true,cookieCount:12,checkedAt:1,verified:true}];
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
 }finally{await page.close()}
}
