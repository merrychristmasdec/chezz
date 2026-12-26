import { useEffect, useState } from 'react'
import type { Session } from './session.ts'

export type Mode='off'|'hint'|'auto'
export const workerFile='generated/stockfish-17.1-lite-single-03e3232.js'

export function useEngine(s:Session, mode:Mode, disable:()=>void, enabled:boolean) {
  const [suggestion,setSuggestion]=useState<{fen:string,move:string}>()
  const chess=s.position.chess
  const fen=chess.fen()
  const game=s.game!.match.game
  useEffect(()=>{
    setSuggestion(undefined)
    if(!enabled || mode==='off') return
    let active=true
    let worker:Worker|undefined
    let timeout:number
    const stop=()=>{active=false;window.clearTimeout(timeout);worker?.terminate()}
    const fail=()=>{
      if(!active)return
      stop()
      disable()
      s.notify('Analysis unavailable. You can still play manually.')
    }
    try {
      worker=new Worker(import.meta.env.BASE_URL+workerFile)
      worker.onerror=fail
      timeout=window.setTimeout(fail,20000)
      worker.onmessage=({data})=>{
        if(!active || typeof data!=='string') return
        const line=data.trim()
        if(line==='uciok') worker?.postMessage('isready')
        if(line==='readyok') {
          const history=chess.history({verbose:true}).map(m=>m.lan)
          worker?.postMessage('position startpos'+(history.length?' moves '+history.join(' '):''))
          const ms=s.game?.match.minutes?Math.max(60,Math.min(1200,Math.floor(s.remaining(chess.turn())/25))):1400
          worker?.postMessage('go movetime '+ms)
        }
        const move=line.match(/^bestmove ([a-h][1-8][a-h][1-8][qrbn]?)(?: |$)/)?.[1]
        if(!move) return
        if(!s.synced || !s.playing || s.game?.match.game!==game || s.position.chess.fen()!==fen || s.game.pending) return stop()
        if(!chess.moves({verbose:true}).some(m=>m.lan===move))return fail()
        stop()
        if(mode==='auto') s.action(move)
        else setSuggestion({fen,move})
      }
      worker.postMessage('uci')
    } catch {fail()}
    return stop
  },[s,game,mode,enabled,fen,chess,disable])
  return enabled && mode==='hint' && suggestion?.fen===fen?suggestion.move:undefined
}
