import {useEffect,useState,useSyncExternalStore} from 'react'
import {Copy,Share2,UserPlus,Users,Swords,X,Check,Timer,Send,WifiOff,UserRoundMinus} from 'lucide-react'
import {Avatar} from './Art.tsx'
import {displayCode,duration,timers,type Player,type Minutes,type Profile} from './model.ts'
import {Session} from './session.ts'
import {Modal} from './Modal.tsx'
import {Match,Waiting} from './Match.tsx'

function Dashboard({s}:{s:Session}){
  const [input,setInput]=useState('')
  const [target,select]=useState<Player>()
  const [remove,choose]=useState<Player>()
  const [minutes,setTime]=useState<Minutes>(0)
  const code=displayCode(s.me.code)
  const online=s.connection==='Online'
  const copy=async(share=false)=>{
    try{
      const text='Play CHEZZ with me! My friend code is '+code
      const url=location.origin+location.pathname
      if(share && navigator.share) return await navigator.share({title:'CHEZZ',text,url})
      await navigator.clipboard.writeText(share?text+' · '+url:code)
      s.notify(share?'Invite text copied. Paste it to a friend.':'Friend code copied!')
    }catch(e){if((e as Error).name!=='AbortError')s.notify('Select your code and copy it manually.')}
  }
  const list=s.book.friends.slice().sort((a,b)=>Number(s.online.has(b.code))-Number(s.online.has(a.code)))
  return <main className="layout lobby">
    <section className="grid content-start gap-5">
      <div className="panel identity">
        <div className="flex items-center gap-4"><Avatar id={s.me.avatar} size={66}/><div className="min-w-0">
          <h2 className="name">{s.me.name}</h2>
          <small className="flex items-center gap-2 mt-1" role="status">{online?<i className="dot live"/>:s.connection.includes('…')?<Waiting/>:<WifiOff size={16}/>}{s.connection}</small>
        </div></div>
        <h3>Your friend code</h3>
        <div className="code flex items-center justify-between gap-1"><code>{code}</code>
          <button aria-label="Copy friend code" title="Copy code" className="icon" onClick={()=>copy()}><Copy/></button>
          <button aria-label="Share friend code" title="Share code" className="icon" onClick={()=>copy(true)}><Share2/></button>
        </div>
      </div>
      <form className="panel" onSubmit={e=>{e.preventDefault();s.request(input)}}>
        <h2 className="flex items-center gap-3"><UserPlus className="accent"/> Add a friend</h2>
        <p className="mt-2">Both of you need CHEZZ open to connect.</p>
        <input className="my-4" aria-label="Friend code" required placeholder="Enter a friend code" autoComplete="off" value={input} onChange={e=>setInput(e.target.value)} maxLength={20}/>
        <button className="primary" disabled={!!s.seeking.size}>{s.seeking.size?<><Waiting/>Checking availability…</>:<>Send friend request <Send size={20}/></>}</button>
      </form>
    </section>
    <section className="panel friends">
      {s.requests.size>0 && <div className="mb-6">
        <h3>Friend requests</h3>
        {[...s.requests.values()].map(({player:p})=><div className="row" key={p.code}>
          <Avatar id={p.avatar} size={42}/><div className="grow min-w-0"><b className="name">{p.name}</b><small>{displayCode(p.code)}</small></div>
          <button aria-label="Accept friend request" title="Accept" className="icon green" onClick={()=>s.respond(p.code,true)}><Check/></button>
          <button aria-label="Reject friend request" title="Reject" className="icon" onClick={()=>s.respond(p.code,false)}><X/></button>
        </div>)}
      </div>}
      <div className="flex items-center justify-between mb-5 gap-3">
        <h2 className="flex items-center gap-3"><Users className="accent"/> Friends</h2><small>{list.filter(p=>s.online.has(p.code)).length} online</small>
      </div>
      {list.map(p=><div className="row" key={p.code}>
        <Avatar id={p.avatar}/>
        <div className="grow min-w-0"><strong className="name">{p.name}</strong><small className="flex items-center gap-2"><i className={s.online.has(p.code)?'dot live':'dot'}/>{s.online.has(p.code)?'Online':'Offline'}</small></div>
        {s.online.has(p.code)&&<button className="small green" onClick={()=>select(p)}><Swords/>Challenge</button>}
        <button className="icon" aria-label={'Remove '+p.name} onClick={()=>choose(p)}><UserRoundMinus/></button>
      </div>)}
      {!list.length && <div className="empty-state"><div className="buddy"><Avatar id={(s.me.avatar+1)%8} size={74}/><Avatar id={(s.me.avatar+3)%8} size={74}/></div>
        <h2>Bring a rival.</h2><p>Share your code with a friend.<br/>Bragging rights are on the line.</p></div>}
      {s.delivered.size>0&&<p className="offer">{s.delivered.size} friend request{s.delivered.size>1?'s':''} awaiting a reply.</p>}
    </section>
    {target && !s.incoming && <Modal title="Challenge a friend" close={()=>select(undefined)}>
      <div className="flex gap-3 items-center mb-6"><Avatar id={target.avatar}/><b className="name">{target.name}</b></div>
      <h3><Timer size={19}/>Time per player</h3><div className="grid grid-cols-2 gap-3 mt-3 mb-5">{timers.map(n=><button key={n} aria-pressed={minutes===n} className={'small '+(minutes===n?'picked':'')} onClick={()=>setTime(n)}>{duration(n)}</button>)}</div>
      <button className="primary" onClick={()=>{s.challenge(target,minutes);select(undefined)}}>Send challenge <Swords/></button>
    </Modal>}
    {remove && <Modal title="Remove friend?" close={()=>choose(undefined)}><p className="mb-5">You’ll need a new request to play with {remove.name} again.</p><button className="small danger w-full" onClick={()=>{s.remove(remove.code);choose(undefined)}}>Remove friend</button></Modal>}
  </main>
}
export function Lobby({profile,sound}:{profile:Profile,sound:boolean}) {
  const [s]=useState(()=>new Session(profile.player))
  useSyncExternalStore(s.subscribe,s.snapshot)
  useEffect(s.start,[s])
  const invite=s.incoming||s.outgoing
  return <>
    {s.problem&&<p role="alert" className="text-center">{s.problem}</p>}
    {s.game && !s.game.hidden?<Match key={s.game.match.game} s={s} special={profile.special} sound={sound}/>:<Dashboard s={s}/>}
    {invite&&<Modal title={(s.incoming?'Incoming ':'Sending ')+(invite.match.rematch?'rematch':'challenge')} close={()=>s.incoming?s.reply(false):s.cancel()}>
      <div className="flex items-center gap-3"><Avatar id={invite.player.avatar} size={58}/><div className="min-w-0"><b className="name">{invite.player.name}</b><p>{duration(invite.match.minutes)} · Random colors</p></div></div>
      {s.incoming?<div className="grid grid-cols-2 gap-3 mt-6">
        <button className="small" onClick={()=>s.reply(false)}>Decline</button><button className="small green" onClick={()=>s.reply(true)}>Accept</button>
      </div>:<><p className="flex items-center gap-3 my-5"><Waiting/> Waiting for a reply…</p><button className="small w-full" onClick={s.cancel}>Cancel challenge</button></>}
    </Modal>}
    {s.toast&&<div role="status" className="toast">{s.toast}</div>}
  </>
}
