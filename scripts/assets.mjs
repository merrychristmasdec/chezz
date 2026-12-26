import {readFileSync,writeFileSync,mkdirSync,copyFileSync,existsSync,readdirSync} from 'node:fs'
import sharp from 'sharp'

const out='public/generated/'
mkdirSync(out,{recursive:true})
const engine='stockfish-17.1-lite-single-03e3232'
for(const ext of ['js','wasm'])copyFileSync('node_modules/stockfish/src/'+engine+'.'+ext,out+engine+'.'+ext)
copyFileSync('node_modules/stockfish/AUTHORS',out+'stockfish-authors.txt')
copyFileSync('LICENSE',out+'GPL-3.0.txt')
const svg=readFileSync('public/crown.svg','utf8')
for(const size of [180,192,512,0]){
  const n=size||512, icon=Math.round(n*(size?.8:.64))
  const graphic=await sharp(Buffer.from(svg),{density:600}).resize(icon).png().toBuffer()
  await sharp({create:{width:n,height:n,channels:4,background:'#151914'}})
    .composite([{input:graphic,gravity:'centre'}]).png().toFile(out+(size?'icon-'+size:'maskable')+'.png')
}
let notices=readFileSync('THIRD_PARTY.md','utf8')+'\n'
for(const [dir,info] of Object.entries(JSON.parse(readFileSync('package-lock.json','utf8')).packages)){
  if(!dir || info.dev || !existsSync(dir))continue
  const name=dir.split('node_modules/').pop()
  const license=readdirSync(dir).find(n=>/^(licen[sc]e|copying)(\..*)?$/i.test(n))
  notices+='\n---\n'+name+' '+info.version+' ('+info.license+')\nhttps://registry.npmjs.org/'+name+'/-/'+name.split('/').pop()+'-'+info.version+'.tgz\n'
  if(license)notices+=readFileSync(dir+'/'+license,'utf8')+'\n'
}
writeFileSync(out+'licenses.txt',notices)
const url='https://raw.githubusercontent.com/Calinou/kenney-interface-sounds/4596a49eaf5a533948d49a47467f606bcdea70ff/addons/kenney_interface_sounds/click_001.wav'
if(!existsSync(out+'move.wav')){
  try {
    const response=await fetch(url,{signal:AbortSignal.timeout(10000)})
    const file=Buffer.from(await response.arrayBuffer())
    if(!response.ok || file.toString('ascii',0,4)!=='RIFF' || file.toString('ascii',8,12)!=='WAVE')throw Error('Invalid WAV')
    writeFileSync(out+'move.wav',file)
  } catch(error) {
    if(process.env.GITHUB_ACTIONS)throw error
    console.warn('Offline build: move audio will use its pinned public URL.')
  }
}
writeFileSync(out+'audio.json',JSON.stringify({url:existsSync(out+'move.wav')?'generated/move.wav':url}))
