import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, mkdirSync } from 'node:fs'
import { resolve, sep } from 'node:path'

// Deterministic local signaling for two real PeerJS clients. This relay routes
// WebRTC negotiation only. All application bytes cross their RTCDataChannel.
const peers = new Map()
function relay(ws) {
  const id=new URL(ws.url()).searchParams.get('id')
  if(!id) return ws.send(JSON.stringify({type:'ID-TAKEN'}))
  peers.set(id,ws)
  ws.onClose(()=>{if(peers.get(id)===ws)peers.delete(id)})
  ws.onMessage(data=>{
    const packet=JSON.parse(data)
    if(packet.type==='HEARTBEAT')return
    if(process.env.DEBUG_RTC) console.log(packet.type, packet.payload?.candidate?.candidate?.split(' ')[2]);const other=peers.get(packet.dst)
    if(!other)ws.send(JSON.stringify({type:'EXPIRE',src:packet.dst}))
    else other.send(JSON.stringify({...packet,src:id}))
  })
  ws.send(JSON.stringify({type:'OPEN'}))
}
const isolated=process.argv.includes('--isolated')
const site=isolated?'test-results/isolated':'dist'
if(isolated){
  if(process.env.TEST_URL||process.env.LIVE_SIGNALING)throw Error('Isolated tests need a local test origin')
  const {build}=await import('vite')
  await build({base:'/chezz/',resolve:{alias:{peerjs:resolve('tests/isolated.mjs')}},build:{outDir:site},logLevel:'error'})
}
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true,args:process.env.LIVE_SIGNALING?[]:['--disable-features=WebRtcHideLocalIpsWithMdns']})
const base=process.env.BASE_PATH||readFileSync(site+'/index.html','utf8').match(/href="([^"]*)manifest.webmanifest/)[1]
const url=process.env.TEST_URL || 'https://chezz.test'+base
const errors=[]
mkdirSync('test-results',{recursive:true})
async function client(mobile) {
  const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1366,height:820},hasTouch:mobile, isMobile:mobile,serviceWorkers:process.env.TEST_URL?'allow':'block'})
  if(!process.env.LIVE_SIGNALING) await ctx.routeWebSocket(/peerjs\?/,relay)
  if(isolated || !process.env.TEST_URL) await ctx.route('**/*',r=>{
    const path=new URL(r.request().url()).pathname
    const file=resolve(site,path.slice(base.length)||'index.html')
    if(!file.startsWith(resolve(site)+sep)||!path.startsWith(base)||!existsSync(file))return r.abort()
    return r.fulfill({path:file})
  })
  const page=await ctx.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  page.on('console',m=>{if(process.env.DEBUG_RTC || (m.type()==='error' && !m.text().includes('net::ERR_FAILED')))console.warn(m.text().slice(0,200))})
  if(process.env.DEBUG_RTC)await page.addInitScript(()=>{
    const Native=RTCPeerConnection
    window.RTCPeerConnection=class extends Native{
      constructor(...args){super(...args)
        this.addEventListener('iceconnectionstatechange',()=>console.log('ICE',this.iceConnectionState))
        this.addEventListener('connectionstatechange',()=>console.log('Peer',this.connectionState))
        this.addEventListener('datachannel',ev=>console.log('data channel',ev.channel.readyState))
        this.addEventListener('icecandidate',ev=>console.log('type',ev.candidate?.type,ev.candidate?.address?.endsWith('.local')?'mdns':'ip'))
      }
    }
  })
  await page.goto(url)
  return page
}
const button=(p,name)=>p.getByRole('button',{name,exact:true})
const see=(p,t)=>p.getByText(t,{exact:true}).first().waitFor()
const capture=(p,name)=>p.screenshot({path:'test-results/'+name+'.png',fullPage:true,animations:'disabled'})
const noOverflow=async p=>assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
async function register(p,name) {
  await p.getByLabel('Display name').fill(name)
  await button(p,'Let’s play').click()
  await see(p,'Online')
  return p.locator('code').innerText()
}
async function square(p,cell) {
  const b=await p.locator('cg-board').boundingBox()
  const flip=await p.locator('.orientation-black').count()>0
  const file='abcdefgh'.indexOf(cell[0]),rank=Number(cell[1])-1
  return [b.x+b.width*((flip?7-file:file)+.5)/8,b.y+b.height*((flip?rank:7-rank)+.5)/8]
}
async function play(p,from,to,drag=false) {
  const start=await square(p,from),end=await square(p,to)
  if(drag){
    await p.mouse.move(...start);await p.mouse.down();await p.mouse.move(...end,{steps:12});await p.mouse.up()
  }else{
    await p.mouse.click(...start)
    await p.locator('square.move-dest').first().waitFor()
    await p.mouse.click(...end)
  }
}
let a,b
try{
  a=await client(false)
  b=await client(true)
  await Promise.all([capture(a,'welcome'),capture(b,'mobile'),noOverflow(a),noOverflow(b)])
  console.log('Desktop and mobile welcome rendered')
  await button(a,'Sir Ribbit').click()
  await button(b,'Light theme').click()
  const ca=await register(a,'Peter-win'),cb=await register(b,'Alex')
  assert.notEqual(ca,cb)
  await a.reload({waitUntil:'domcontentloaded'})
  await see(a,'Online')
  assert.equal(await a.locator('code').innerText(),ca)
  assert.equal(await a.getByText('Peter-win').count(),0)
  await see(a,'Peter')
  console.log('Profiles persisted')
  if(!process.env.LIVE_SIGNALING){
    await a.getByLabel('Friend code',{exact:true}).fill('AAAA-BBBB-CCCC')
    await button(a,'Send friend request').click()
    await a.getByText(/No delivery confirmation/).waitFor()
    assert.equal(await button(b,'Accept friend request').count(),0)
    console.log('Unreachable code handled without false delivery')
  }
  await a.getByLabel('Friend code',{exact:true}).fill(cb)
  await button(a,'Send friend request').click()
  await button(b,'Reject friend request').click()
  await see(a,'Alex declined your request.')
  await button(a,'Send friend request').click()
  await button(b,'Accept friend request').click()
  await button(a,'Challenge').waitFor()
  await capture(a,'friends')
  await see(b,'Peter')
  await noOverflow(b)
  console.log(isolated?'Friends connected over isolated test transport':'Friends connected over WebRTC')
  async function invite(){
    await button(a,'Challenge').click()
    await button(a,'5 min').click()
    await button(a,'Send challenge').click()
  }
  await invite()
  await button(b,'Decline').click()
  await see(a,'Your friend declined or is busy.')
  await invite()
  await button(b,'Accept').click()
  await a.locator('cg-board').waitFor()
  await b.locator('cg-board').waitFor()
  const white=await a.locator('.orientation-white').count()?a:b
  const black=white===a?b:a
  assert.equal(await black.locator('.orientation-black').count(),1)
  await see(white,'Your move')
  await Promise.all([capture(a,'game'),capture(b,'game-mobile'),noOverflow(b)])
  await play(white,'e2','e4')
  await see(black,'e4')
  await play(black,'e7','e5',true)
  await see(white,'e5')
  assert.equal(await button(b,'Alex').count(),0)
  if(white===b){await play(b,'g1','f3');await see(a,'Nf3')}
  await see(a,'Your move')
  console.log('Invitation, board orientation, tap and drag verified')
  await button(a,'Peter').click()
  await button(a,'Hint mode').click()
  await a.locator('square.recommend').waitFor({timeout:30000})
  assert.equal(await b.locator('square.recommend').count(),0)
  await capture(a,'hint')
  await button(a,'Peter').click()
  await button(a,'Peter').click()
  await button(a,'Auto mode').click()
  await see(b,'Your move')
  await button(a,'Peter').click()
  const notation=await a.locator('.moves').innerText()
  assert.equal(await b.locator('.moves').innerText(),notation)
  console.log('Stockfish WASM hint and automatic legal move verified')
  await b.reload({waitUntil:'domcontentloaded'})
  await see(b,'Your move')
  assert.equal(await b.locator('.moves').innerText(),notation)
  await a.reload({waitUntil:'domcontentloaded'})
  await a.locator('cg-board').waitFor()
  await a.getByText(/^(Alex to move|Check!)$/).waitFor()
  await see(b,'Your move')
  assert.equal(await a.locator('.moves').innerText(),notation)
  await button(b,'Offer draw').click()
  await button(a,'Accept draw').click()
  await see(b,'Draw by agreement')
  await button(b,'Rematch').click()
  await button(a,'Accept').click()
  await a.getByRole('button',{name:'Resign',exact:true}).waitFor()
  await button(a,'Resign').click()
  await button(a,'Yes, resign').click()
  await b.getByText(/wins by resignation/).waitFor()
  await button(a,'Friends').click()
  await button(a,'Remove Alex').click()
  await button(a,'Remove friend').click()
  await see(a,'Bring a rival.')
  if(process.env.TEST_URL){
    await a.evaluate(()=>navigator.serviceWorker.ready)
    await a.context().setOffline(true)
    await a.reload({waitUntil:'domcontentloaded'})
    await see(a,'Peter')
    await see(a,'Offline • Internet required')
    await a.context().setOffline(false)
    console.log('Offline browser restart verified')
  }
  for(const width of [320,375,768,820,1024]){
    await a.setViewportSize({width,height:820})
    await noOverflow(a)
  }
  assert.deepEqual(errors,[])
  console.log('Reconnect, state restoration, draw, rematch, resignation and removal verified')
}catch(error){
  for(const [page,name] of [[a,'a'],[b,'b']])if(page) {
    console.log(name,(await page.locator('body').innerText().catch(()=>'' )).slice(0,450))
    await capture(page,'failure-'+name).catch(()=>{})
  }
  throw error
}finally{await browser.close()}
