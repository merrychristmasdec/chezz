import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'

const read=f=>readFileSync('dist/'+f)
const html=read('index.html').toString()
const base=html.match(/href="([^"]*)manifest.webmanifest/)[1]
if(process.env.BASE_PATH)assert.equal(base,process.env.BASE_PATH)
for(const [,url] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
  assert(url.startsWith(base),url+' escapes base')
  assert(existsSync('dist/'+url.slice(base.length)),url+' missing')
}
const manifest=JSON.parse(read('manifest.webmanifest'))
assert.equal(manifest.scope,'./')
for(const icon of manifest.icons)assert.equal(read(icon.src).readUInt32BE(16),parseInt(icon.sizes,10))
const engine='generated/stockfish-17.1-lite-single-03e3232'
assert(WebAssembly.validate(read(engine+'.wasm')))
assert(read(engine+'.js').length>10000)
assert(read('generated/licenses.txt').includes('Stockfish'))
const hooks={},root='https://example.test'+base,stored=new Set()
const cache={
  async addAll(files){for(const f of files){assert(existsSync('dist/'+f));stored.add(root+f)}},
  async match(key){return stored.has(key)?'cached response':null}
}
const self={registration:{scope:root},addEventListener:(t,f)=>{hooks[t]=f},clients:{claim:()=>{}}}
vm.runInNewContext(read('sw.js').toString(),{self,URL,caches:{open:async()=>cache,keys:async()=>[]}})
let job
const run=promise=>{job=promise}
hooks.install({waitUntil:run})
await job
hooks.activate({waitUntil:run})
await job
for(const url of [root,root+'manifest.webmanifest',root+engine+'.js']){
  hooks.fetch({request:{method:'GET',url,mode:url===root?'navigate':'cors'},respondWith:run})
  assert.equal(await job,'cached response')
}
assert([...stored].some(f=>f.endsWith('.css')))
console.log('Validated '+base+' assets, install icons, WASM and offline shell ('+stored.size+' entries).')
