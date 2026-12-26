import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
const files=readdirSync('dist',{recursive:true,withFileTypes:true}).filter(f=>f.isFile())
  .map(f=>(f.parentPath+'/'+f.name).replaceAll('\\','/').slice(5)).filter(f=>f!=='sw.js')
const hash=createHash('sha256')
for(const f of files.sort())hash.update(f).update(readFileSync('dist/'+f))
const shell=files.filter(n=>!n.endsWith('.wasm') && !n.endsWith('.txt'))
writeFileSync('dist/sw.js',`
const root=self.registration.scope
const prefix='chezz-'+root+'-'
const cache=prefix+'${hash.digest('hex').slice(0,16)}'
const shell=${JSON.stringify(shell)}
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(shell))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cache)await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
  const r=e.request
  if(r.method!=='GET'||!r.url.startsWith(root))return
  const key=r.mode==='navigate'?new URL('index.html',root).href:r.url
  if(!shell.some(name=>new URL(name,root).href===key) && !key.endsWith('.wasm'))return
  e.respondWith((async()=>{
    const c=await caches.open(cache)
    const hit=await c.match(key)
    if(hit)return hit
    const response=await fetch(r)
    if(response.ok && response.status===200)await c.put(key,response.clone())
    return response
  })())
})
`)
console.log('Offline shell:',shell.length,'files')
