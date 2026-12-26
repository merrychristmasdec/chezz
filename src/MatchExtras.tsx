import {useEffect, useRef, useState} from 'react'
import {Flame, X} from 'lucide-react'
import {z} from 'zod'
import {colorName, reactions, type Reaction} from './model.ts'
import {reactionDelay, type Session} from './session.ts'
import {read, save} from './storage.ts'
import {roast} from './roasts.ts'

const labels:Record<Reaction,string>={
  '😂':'Laugh','🔥':'Fire','😱':'Shocked','💀':'Dead','🤡':'Clown','🤝':'Handshake'
}

export function ReactionBar({s}:{s:Session}) {
  const [cooldown,wait]=useState(false)
  useEffect(()=>{
    if(!cooldown) return
    const id=setTimeout(()=>wait(false),reactionDelay)
    return ()=>clearTimeout(id)
  },[cooldown])
  return <div className="reactions" role="group" aria-label="Send a reaction">
    {reactions.map(emoji=><button key={emoji} title={labels[emoji]} aria-label={'React with '+labels[emoji]}
      disabled={cooldown || !s.synced} onClick={()=>{if(s.react(emoji)) wait(true)}}>{emoji}</button>)}
  </div>
}

export function Bubble({s,local}:{s:Session,local:boolean}) {
  const [event,show]=useState<{emoji:Reaction,key:number}>()
  useEffect(()=>{
    let timer:number
    const unsubscribe=s.onReaction((mine,emoji)=>{
      if(mine!==local) return
      show({emoji,key:performance.now()})
      window.clearTimeout(timer)
      timer=window.setTimeout(()=>show(undefined),2400)
    })
    return ()=>{window.clearTimeout(timer);unsubscribe()}
  },[s,local])
  return <span className="reaction-slot" aria-live="polite" aria-atomic="true">
    {event&&<span key={event.key} className="bubble">
      <span className="sr-only">{local?'You':s.game?.rival.name} reacted with {labels[event.emoji]}</span>
      <span aria-hidden="true">{event.emoji}</span>
    </span>}
  </span>
}

export function Commentary({s,status}:{s:Session,status:string}) {
  const [on,set]=useState(()=>read('roasts',z.boolean())??true)
  const disconnected=!s.synced && s.playing
  return <div>
    <div className="match-head">
      <h2 role="status">{status}</h2>
      <button className="roast" aria-label="Roast mode" title="Toggle Roast Mode" aria-pressed={on}
        onClick={()=>{set(!on);save('roasts',!on)}}>
        <Flame size={16} fill={on?'currentColor':'none'}/>Roast<span className="switch"/>
      </button>
    </div>
    {disconnected?<p>Clocks paused. Reopen CHEZZ on both devices with internet access.</p>:
      on&&<p className="quip" aria-live="polite">{roast(s.position)}</p>}
  </div>
}

export function Funeral({s}:{s:Session}) {
  const {result,chess}=s.position
  const mate=result.endsWith('by checkmate')
  const wasMate=useRef(mate)
  const [visible,show]=useState(false)
  useEffect(()=>{
    if(mate && !wasMate.current)show(true)
    wasMate.current=mate
  },[mate])
  useEffect(()=>{
    if(!visible)return
    const timer=setTimeout(()=>show(false),4400)
    const skip=(e:KeyboardEvent)=>{if(e.key==='Escape')show(false)}
    window.addEventListener('keydown',skip)
    return ()=>{clearTimeout(timer);window.removeEventListener('keydown',skip)}
  },[visible])
  if(!visible || !mate)return null
  const white=chess.turn()==='w'
  return <button type="button" className="funeral" aria-label="Dismiss king funeral" onClick={()=>show(false)}>
    <X className="skip" size={22}/>
    <svg viewBox="0 0 240 175" aria-hidden="true">
      <ellipse cx="120" cy="154" rx="83" ry="7" fill="#080f0b" opacity=".6"/>
      <g className="fallen" stroke={white?'#181c1a':'#fff7df'} strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
        <path fill={white?'#fff6dc':'#222725'} d="M112 61V49H99V34h13V21h16v13h13v15h-13v12
          C163 42 179 67 152 92L145 98 152 129H159Q166 129 166 138V145H74V138Q74 129 81 129H88L95 98 88 92C61 67 77 42 112 61Z"/>
        <path d="M90 96H150M85 129H155M100 72l9 9m0-9-9 9m31-9 9 9m0-9-9 9"/>
      </g>
      <g className="halo" fill="none" stroke="#ffd877" strokeWidth="5">
        <ellipse cx="120" cy="28" rx="38" ry="10" transform="rotate(-10 120 28)"/>
        <path d="M52 54v14m-7-7h14m136-20v18m-9-9h18m-29 27v10m-5-5h10" strokeLinecap="round" strokeWidth="3"/>
      </g>
    </svg>
    <strong>R.I.P. {colorName(chess.turn())} King</strong>
    <span>He had one job.</span>
  </button>
}
