import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import { ArrowRight, Sun, Moon, Volume2, VolumeX, CircleHelp, UserRound, Check, Shuffle, LockKeyhole, Sparkles, Download } from 'lucide-react'
import { z } from 'zod'
import '@fontsource/lilita-one/latin-400.css'
import '@fontsource-variable/nunito/wght.css'
import { characters, Avatar, Hero } from './Art.tsx'
import { profile, type Profile } from './model.ts'
import { read, save, loadProfile } from './storage.ts'
import { Lobby } from './Lobby.tsx'
import { Modal } from './Modal.tsx'
import './style.css'

function Welcome({onCreate}:{onCreate:(p:Profile)=>void}) {
  const [name,change]=useState('')
  const [avatar,choose]=useState(0)
  const [error,fail]=useState('')
  return <main className="layout welcome">
    <section className="splash">
      <h1>Chess.<br/><span>But not quite.</span></h1>
      <Hero/>
    </section>
    <form className="panel create" onSubmit={e=>{
      e.preventDefault()
      if(!name.trim()) return fail('Pick a display name first.')
      const p=profile(name,avatar)
      if(!save('me',p))return fail('Enable browser storage to keep your profile on this device.')
      onCreate(p)
    }}>
      <h2>Who’s playing?</h2>
      <p>Pick a name and a face for the board.</p>
      <div className="flex items-center justify-between mt-7 mb-2"><label htmlFor="name">Display name</label><small className="counter">{name.length}/24</small></div>
      <div className="display-input"><UserRound size={20}/><input id="name" maxLength={24} value={name} autoComplete="off" spellCheck={false} placeholder="Enter your name" onChange={e=>{change(e.target.value);fail('')}}/></div>
      <div className="flex items-center justify-between mt-5 mb-3"><label id="avatar">Choose your avatar</label>
        <button type="button" className="shuffle" onClick={()=>choose((avatar+1+Math.floor(Math.random()*7))%8)}><Shuffle size={15}/> Shuffle</button>
      </div>
      <div className="avatars" role="group" aria-labelledby="avatar">
        {characters.map((c,i)=><button type="button" title={c} key={c} aria-label={c} aria-pressed={avatar===i} className="avatar" onClick={()=>choose(i)}>
          <Avatar id={i} size={70}/>{i===avatar&&<span className="tick"><Check size={13} strokeWidth={4}/></span>}
        </button>)}
      </div>
      {error&&<p role="alert">{error}</p>}
      <button className="primary mt-7" type="submit">Let’s play <ArrowRight strokeWidth={2.6}/></button>
      <small className="note"><LockKeyhole size={14}/> No sign-up. Saved on this device.</small>
    </form>
  </main>
}
function App(){
  const [me,setMe]=useState(loadProfile)
  const [light,theme]=useState(()=>read('light',z.boolean())??false)
  const [sound,toggle]=useState(()=>read('sound',z.boolean())??true)
  const [help,show]=useState(false)
  const [installer,setInstall]=useState<Event & {prompt:()=>Promise<unknown>}>()
  useEffect(()=>{
    const install=(e:Event)=>{e.preventDefault();setInstall(e as Event & {prompt:()=>Promise<unknown>})}
    window.addEventListener('beforeinstallprompt',install)
    return ()=>window.removeEventListener('beforeinstallprompt',install)
  },[])
  useEffect(()=>{document.documentElement.dataset.theme=light?'light':'dark';save('light',light)},[light])
  useEffect(()=>{save('sound',sound)},[sound])
  return <>
    <header>
      <div className="brand"><img src={import.meta.env.BASE_URL+'crown.svg'} alt=""/>CHEZZ</div>
      <nav className="flex items-center gap-2">
        {installer&&<button className="icon" aria-label="Install CHEZZ" onClick={()=>{void installer.prompt();setInstall(undefined)}}><Download/></button>}
        <button className="icon" title={sound?'Mute sounds':'Enable sounds'} aria-label={sound?'Mute sounds':'Enable sounds'} onClick={()=>toggle(!sound)}>{sound?<Volume2/>:<VolumeX/>}</button>
        <button className="icon" title="Change theme" aria-label={light?'Dark theme':'Light theme'} onClick={()=>theme(!light)}>{light?<Moon/>:<Sun/>}</button>
        <button className="help" onClick={()=>show(true)} aria-label="How to play"><CircleHelp size={19}/><span>How to play</span></button>
      </nav>
    </header>
    {me?<Lobby profile={me} sound={sound}/>:<Welcome onCreate={setMe}/>}
    <footer><Sparkles size={16}/> CHEZZ is a casual chess variant with hidden gameplay surprises.</footer>
    {help&&<Modal title="How to play" close={()=>show(false)}>
      <div className="rules grid gap-4">
        <p><b>1. Bring a friend.</b> Choose a name and avatar, then share your code privately. Your profile stays in this browser.</p>
        <p><b>2. Connect.</b> Keep both devices online. One friend sends a request and the other accepts. Only connected friends can play.</p>
        <p><b>3. Challenge.</b> Pick a clock. After acceptance, colors are random and White moves first. Tap a piece to see legal moves or drag to move.</p>
        <p><b>4. Have a laugh.</b> Tap an emoji to react to your friend’s move. Toggle Roast to turn the commentary on or off on your screen. Tap the king’s farewell to skip it.</p>
        <p><b>Keep it casual.</b> Hidden gameplay surprises are part of CHEZZ. Play for fun with friends you trust.</p>
        <p><b>Install.</b> Use your browser’s Install option, or Share → Add to Home Screen on iPhone.</p>
        <div className="flex flex-wrap gap-4">
          {import.meta.env.VITE_SOURCE_URL&&<a href={import.meta.env.VITE_SOURCE_URL} target="_blank" rel="noreferrer">Source code</a>}
          <a href={import.meta.env.BASE_URL+'generated/licenses.txt'} target="_blank" rel="noreferrer">Open-source licenses</a>
          <a href="https://github.com/nmrugg/stockfish.js/tree/v17.1.0" target="_blank" rel="noreferrer">Stockfish source</a>
        </div>
      </div>
    </Modal>}
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
if(import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register(import.meta.env.BASE_URL+'sw.js').catch(()=>console.warn('Offline caching unavailable.'))
}
