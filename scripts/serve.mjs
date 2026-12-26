// Dependency-free localhost preview for the prebuilt Windows distribution.
import {createServer} from 'node:http'
import {createReadStream,existsSync,readFileSync,statSync} from 'node:fs'
import {resolve,sep,extname} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../dist',import.meta.url))
const index=resolve(root,'index.html')
if(!existsSync(index))throw Error('No build found. Run npm ci and npm run build first.')
const base=readFileSync(index,'utf8').match(/href="([^"]*)manifest.webmanifest/)[1]
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css',
  '.webmanifest':'application/manifest+json','.woff2':'font/woff2','.woff':'font/woff',
  '.wasm':'application/wasm','.json':'application/json','.png':'image/png','.svg':'image/svg+xml',
  '.wav':'audio/wav','.txt':'text/plain; charset=utf-8'}
const server=createServer((req,res)=>{
  const path=new URL(req.url,'http://127.0.0.1').pathname
  if(path==='/'&&base!=='/'){res.writeHead(302,{Location:base});res.end();return}
  const target=resolve(root,path.slice(base.length)||'index.html')
  if(!['GET','HEAD'].includes(req.method) || !path.startsWith(base)|| !target.startsWith(root+sep)||
    !existsSync(target)||!statSync(target).isFile()){
    res.writeHead(404);res.end();return
  }
  res.writeHead(200,{'Content-Type':types[extname(target)]||'application/octet-stream',
    'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'})
  createReadStream(target).pipe(res)
})
server.listen(4173,'127.0.0.1',async()=>{
  const url='http://127.0.0.1:4173'+base
  console.log('CHEZZ is running at '+url+'   Press Ctrl+C to stop.')
  if(process.argv.includes('--open')&&process.platform==='win32'){
    const {spawn}=await import('node:child_process')
    spawn('explorer.exe',[url],{windowsHide:true,stdio:'ignore'})
  }
})
