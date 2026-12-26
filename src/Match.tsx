import { useEffect, useRef, useState, useCallback, useLayoutEffect } from 'react'
import { Chessground } from 'chessground'
import type { Key, Dests } from 'chessground/types'
import type { Api } from 'chessground/api'
import 'chessground/assets/chessground.base.css'
import 'chessground/assets/chessground.cburnett.css'
import { Clock3, Handshake, Flag, RotateCcw, ListOrdered, ChevronLeft, LoaderCircle, Infinity as Forever, Swords, OctagonX } from 'lucide-react'
import { type Color, type Square } from 'chess.js'
import { Avatar } from './Art.tsx'
import { Modal } from './Modal.tsx'
import { playerSide, opposite, colorName, duration } from './model.ts'
import type { Session } from './session.ts'
import { useEngine, type Mode } from './engine.ts'
import { Bubble, Commentary, Funeral, ReactionBar } from './MatchExtras.tsx'

function Clock({s,color}:{s:Session,color:Color}) {
  const [,tick]=useState(0)
  const running=s.synced && s.playing && s.position.chess.turn()===color
  const limited=!!s.game?.match.minutes
  useEffect(()=>{
    if(!running || !limited)return
    let shown=Math.ceil(s.remaining(color)/1000)
    const timer=window.setInterval(()=>{
      const next=Math.ceil(s.remaining(color)/1000)
      if(shown!==next){shown=next;tick(n=>n+1)}
    },150)
    return ()=>window.clearInterval(timer)
  },[limited,running,color,s])
  const secs=Math.ceil(s.remaining(color)/1000)
  return <span aria-label={colorName(color)+' clock'} className={'clock '+(running?'active ':'')+(limited && secs<20?'low':'')}>
    {limited?<><Clock3 size={17}/>{String(Math.floor(secs/60)).padStart(2,'0')}:{String(secs%60).padStart(2,'0')}</>:<Forever/>}</span>
}

function Board({s,hint,enabled}:{s:Session,hint?:string,enabled:boolean}) {
  const root=useRef<HTMLDivElement>(null)
  const board=useRef<Api|null>(null)
  const [promotion,promote]=useState('')
  const [reset,update]=useState(0)
  const [entry,setEntry]=useState('')
  const position=s.position
  const chess=position.chess
  // Hold the legal destination while the host confirms. Only the journal
  // updates captures, clocks, history and the result. A refusal rolls back.
  const pending=s.game!.pending?.action
  const preview=pending && /^[a-h][1-8]/.test(pending)?position.legalMoves.find(m=>m.lan===pending):undefined
  const fen=preview?.after??chess.fen()
  const last=preview??position.history.at(-1)
  const side=playerSide(s.game!,s.me)
  const active=enabled && !promotion
  useLayoutEffect(()=>{
    board.current=Chessground(root.current!,{
      premovable:{enabled:false},drawable:{enabled:false,visible:false},disableContextMenu:true,
      animation:{enabled:!matchMedia('(prefers-reduced-motion: reduce)').matches,duration:135},
      orientation:side==='w'?'white':'black',blockTouchScroll:true,
    })
    return ()=>{board.current?.destroy();board.current=null}
  },[side])
  useLayoutEffect(()=>{
    const dests:Dests=new Map()
    if(active) for(const m of position.legalMoves) {
      const targets=dests.get(m.from)??[]
      if(!targets.includes(m.to))targets.push(m.to)
      dests.set(m.from,targets)
    }
    if(!active) board.current?.cancelMove()
    board.current?.set({fen,turnColor:chess.turn()==='w'?'white':'black',check:!preview && chess.isCheck(),
      lastMove:last?[last.from,last.to]:undefined,
      movable:{color:active?(side==='w'?'white':'black'):undefined,free:false,rookCastle:false,dests,
        events:{after:(from,to)=>{
          if(!active || s.position.chess.fen()!==fen || !s.synced) {update(n=>n+1);return}
          if(chess.get(from as Square)?.type==='p' && /[18]/.test(to)) promote(from+to)
          else s.action(from+to)
        }}},
      draggable:{enabled:active},selectable:{enabled:active}
    })
  },[s,fen,side,active,reset,chess,position,last,preview])
  useLayoutEffect(()=>{
    const marks=new Map<Key,string>()
    if(hint){marks.set(hint.slice(0,2) as Key,'recommend');marks.set(hint.slice(2,4) as Key,'target')}
    board.current?.set({highlight:{custom:marks}})
  },[hint,side])
  useEffect(()=>{if(!enabled) promote('')},[enabled])
  return <>
    <div className="board-frame">
      <div className="ground" ref={root} role="group" aria-label={'Chessboard, '+colorName(side)+' at bottom'}/>
      <Funeral s={s}/>
    </div>
    <form className="keyboard" onSubmit={e=>{
      e.preventDefault()
      const move=position.legalMoves.find(m=>m.lan===entry.toLowerCase() || m.san===entry)
      if(move && active){s.action(move.lan);setEntry('')}
      else s.notify('Enter a legal move, such as e2e4.')
    }}><label>Keyboard move<input value={entry} onChange={e=>setEntry(e.target.value)} placeholder="e2e4" disabled={!active}/></label><button className="small">Move</button></form>
    {promotion&&<Modal close={()=>{promote('');update(n=>n+1)}} title="Promote your pawn">
      <div className="grid grid-cols-2 gap-3">{['Queen','Rook','Bishop','Knight'].map((role,i)=><button className="small" key={role} onClick={()=>{s.action(promotion+'qrbn'[i]);promote('')}}>{role}</button>)}</div>
    </Modal>}
  </>
}
const captured:Record<string,string>={p:'♟',r:'♜',n:'♞',b:'♝',q:'♛'}
let moveSound=''
void fetch(import.meta.env.BASE_URL+'generated/audio.json').then(r=>r.json()).then(({url})=>{moveSound=new URL(url,new URL(import.meta.env.BASE_URL,location.origin)).href}).catch(()=>{})
export function Match({s,special,sound}:{s:Session,special:boolean,sound:boolean}) {
  const g=s.game!
  const my=playerSide(g,s.me)
  const {chess,result,offer,ply,history}=s.position
  const last=history.at(-1)
  const [mode,modeSet]=useState<Mode>('off')
  const disable=useCallback(()=>modeSet('off'),[])
  const [dialog,show]=useState<'resign'|'assist'|'abandon'>()
  const close=()=>show(undefined)
  const enabled=s.playing && s.synced && !g.pending && chess.turn()===my
  const {hint,panic}=useEngine(s,mode,disable,enabled && special)
  useEffect(()=>{
    if(mode==='off' && dialog!=='assist') return
    const escape=(e:KeyboardEvent)=>{
      if(e.key!=='Escape')return
      panic()
      if(dialog==='assist')show(undefined)
    }
    window.addEventListener('keydown',escape,true)
    return ()=>window.removeEventListener('keydown',escape,true)
  },[mode,dialog,panic])
  const moves=useRef<HTMLDivElement>(null)
  const prev=useRef(ply)
  useEffect(()=>{
    if(moves.current) moves.current.scrollTop=moves.current.scrollHeight
    if(prev.current!==ply && sound && moveSound){
      const audio=new Audio(moveSound)
      audio.volume=.28
      audio.playbackRate=last?.captured?.length?0.8:1
      void audio.play().catch(()=>{})
    }
    prev.current=ply
  },[ply,sound,last?.captured])
  useEffect(()=>{if(!s.synced || result) {disable();close()}},[s.synced,result,disable])
  const who=(color:Color)=>{
    const local=color===my,p=local?s.me:g.rival
    const pieces=history.filter(m=>m.color===color && m.captured).map(m=>captured[m.captured!]).join('')
    return <div className="player flex items-center gap-3">
      <Avatar id={p.avatar} size={44}/>
      <div className="grow min-w-0">
        <div className="flex gap-2 items-center">
          {local&&special?<button className="name" onClick={()=>{if(s.synced&&s.playing)mode==='off'?show('assist'):panic()}}>{p.name}</button>:<strong className="name">{p.name}</strong>}
          {local&&<span className="you">YOU</span>}
        </div>
        <div className="flex gap-2 items-center"><span className={'side '+color}/><small>{colorName(color)}</small><span className="captures" aria-label={'Captured pieces '+pieces}>{pieces}</span></div>
      </div>
      {s.synced && s.playing && <Bubble s={s} local={local}/>}
      {local && mode!=='off' && <button className="panic" onClick={panic} aria-label="Panic" aria-keyshortcuts="Escape" title="Stop immediately (Esc)">
        <OctagonX size={19}/><span>Panic</span>
      </button>}
      <Clock color={color} s={s}/>
    </div>
  }
  const status=result||(!s.synced?'Reconnecting…':g.pending?'Confirming move…':chess.isCheck()?(chess.turn()===my?'You’re in check!':'Check!'):enabled?'Your move':g.rival.name+' to move')
  return <main className="match layout">
    <div className="board-area">
      {who(opposite(my))}
      <Board s={s} hint={hint} enabled={enabled && mode!=='auto'}/>
      {who(my)}
    </div>
    <aside className="panel sidebar">
      <div className="flex justify-between items-center gap-2 mb-3"><span className="eyebrow"><Swords size={17}/> Friendly match</span><small>{duration(g.match.minutes)}</small></div>
      <Commentary s={s} status={status}/>
      {!result && <ReactionBar s={s}/>}
      {mode!=='off' && <div className="private-mode">{mode==='auto'?'Auto':hint?'Hint · '+hint:enabled?'Thinking…':'Hint ready'} · Panic or Esc to stop</div>}
      {!result && !s.synced && <button className="small mt-3" onClick={()=>show('abandon')}>Leave disconnected game</button>}
      {offer && !result && <div className="offer">
        {offer===my?'Draw offered':<><strong>Accept a draw?</strong><div className="flex gap-2 mt-2"><button className="small green" disabled={!s.synced||!!g.pending} onClick={()=>s.action('draw')}>Accept draw</button><button className="small" disabled={!s.synced||!!g.pending} onClick={()=>s.action('decline')}>Decline</button></div></>}
      </div>}
      <div className="history"><h3><ListOrdered size={19}/> Move history</h3>
        <div ref={moves} className="moves" role="log">
          {!history.length && <div className="empty-log">White goes first.</div>}
          {history.filter(m=>m.color==='w').map((m,i)=><div className="ply" key={i}><span>{i+1}.</span><b>{m.san}</b><b>{history[i*2+1]?.san}</b></div>)}
        </div>
      </div>
      <div className="flex gap-2 controls">
        {result?<><button className="small" onClick={s.dashboard}><ChevronLeft/> Friends</button>
          <button disabled={!s.online.has(g.rival.code)} className="small green" onClick={()=>s.challenge(g.rival,g.match.minutes,true)}><RotateCcw/> Rematch</button></>
        :<><button disabled={!s.synced||!!offer||!!g.pending} className="small" onClick={()=>s.action('offer')}><Handshake/>Offer draw</button>
          <button disabled={!s.synced||!!g.pending} className="small danger" onClick={()=>show('resign')}><Flag/> Resign</button></>}
      </div>
    </aside>
    {dialog==='assist' && <Modal title="Pick a mode" close={close}>
      <p className="mb-4">Only on this screen. Tap your name, hit Panic or press Esc to stop immediately.</p>
      <div className="grid gap-3"><button className="small green" onClick={()=>{modeSet('hint');close()}}>Hint mode</button>
      <button className="small" onClick={()=>{modeSet('auto');close()}}>Auto mode</button></div>
    </Modal>}
    {dialog==='resign'&&<Modal title="Resign this game?" close={close}>
      <p className="mb-5">Your friend wins this round.</p><button className="small danger w-full" onClick={()=>{s.action('resign');close()}}>Yes, resign</button>
    </Modal>}
    {dialog==='abandon'&&<Modal title="Leave the match?" close={close}><p className="mb-4">This removes your saved game. No result will be recorded.</p><button className="small danger w-full" onClick={s.abandon}>Leave match</button></Modal>}
  </main>
}
export function Waiting(){return <LoaderCircle className="animate-spin" size={18}/>}

