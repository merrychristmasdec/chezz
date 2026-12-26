import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { Session } from './session.ts'

export type Mode='off'|'hint'|'auto'
export const workerFile='generated/stockfish-17.1-lite-single-03e3232.js'

export function useEngine(s:Session, mode:Mode, disable:()=>void, enabled:boolean) {
  const [suggestion,setSuggestion]=useState<{fen:string,move:string}>()
  const chess=s.position.chess
  const fen=chess.fen()
  const game=s.game!.match.game
  const workerRef=useRef<Worker|null>(null)
  const halt=useCallback(()=>{
    const worker=workerRef.current
    workerRef.current=null
    if(worker) {
      worker.onmessage=worker.onerror=null
      worker.terminate()
    }
  },[])
  // Panic is synchronous, including while WASM is loading or thinking.
  const panic=useCallback(()=>{
    halt()
    setSuggestion(undefined)
    disable()
  },[halt,disable])
  const live=s.playing && s.synced && mode!=='off'
  useLayoutEffect(()=>{
    if(!live) halt()
    return halt
  },[game,live,halt])
  useLayoutEffect(()=>{
    setSuggestion(undefined)
    if(!enabled || !live) return
    let worker:Worker
    let finished=false
    let timeout:number
    const fail=()=>{
      if(finished || workerRef.current!==worker)return
      window.clearTimeout(timeout)
      panic()
      s.notify('Analysis unavailable. You can still play manually.')
    }
    try {
      const warm=!!workerRef.current
      worker=workerRef.current??new Worker(import.meta.env.BASE_URL+workerFile)
      workerRef.current=worker
      worker.onerror=fail
      timeout=window.setTimeout(fail,20000)
      worker.onmessage=({data})=>{
        if(finished || workerRef.current!==worker || typeof data!=='string') return
        const line=data.trim()
        if(line==='uciok') worker.postMessage('isready')
        if(line==='readyok') {
          const history=s.position.history.map(m=>m.lan)
          worker.postMessage('position startpos'+(history.length?' moves '+history.join(' '):''))
          const ms=s.game?.match.minutes?Math.max(60,Math.min(1200,Math.floor(s.remaining(chess.turn())/25))):1400
          worker.postMessage('go movetime '+ms)
        }
        const move=line.match(/^bestmove ([a-h][1-8][a-h][1-8][qrbn]?)(?: |$)/)?.[1]
        if(!move) return
        if(!s.synced || !s.playing || s.game?.match.game!==game || s.position.chess.fen()!==fen || s.game.pending) return halt()
        if(!s.position.legalMoves.some(m=>m.lan===move))return fail()
        finished=true
        window.clearTimeout(timeout)
        worker.onmessage=null
        if(mode==='auto') s.action(move)
        else setSuggestion({fen,move})
      }
      worker.postMessage(warm?'isready':'uci')
    } catch {
      panic()
      s.notify('Analysis unavailable. You can still play manually.')
    }
    return ()=>{
      window.clearTimeout(timeout)
      // A completed search leaves a warm, idle worker for the next turn.
      if(!finished && workerRef.current===worker) halt()
    }
  },[s,game,mode,live,enabled,fen,chess,panic,halt])
  const hint=enabled && mode==='hint' && suggestion?.fen===fen?suggestion.move:undefined
  return {hint,panic}
}
