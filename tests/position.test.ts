import {test} from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import {makeCommand, Position, profile, codeSchema, wire, outcome, validateOwner, type Step} from '../src/model.ts'

const game=(moves:string[])=>{
  const p=new Position(0)
  for(const m of moves)p.apply({...makeCommand(p,m),spent:0,by:p.chess.turn()},0)
  return p
}
test('profile parsing, public fields and code uniqueness',()=>{
  const ids=new Set()
  for(const name of ['Peter','Alex','John','龙','🐘']){
    const a=profile(name+'-win',3), b=profile(name,4)
    assert.equal(a.special,true)
    assert.equal(a.player.name,name)
    assert.equal(b.special,false)
    assert.equal(profile(name+'-win-win',0).player.name,name)
    assert(!JSON.stringify(a.player).includes('special'))
    ids.add(codeSchema.parse(a.player.code))
    ids.add(codeSchema.parse(b.player.code))
  }
  assert.equal(ids.size,10)
})
test('invalid packets and attempts to add private fields are rejected',()=>{
  const envelope={v:1,id:crypto.randomUUID(),body:{type:'hello',player:profile('New',0).player,friend:false}}
  assert(wire.safeParse(envelope).success)
  assert(!wire.safeParse({...envelope,body:{...envelope.body,player:{...envelope.body.player,special:true}}}).success)
  assert(!wire.safeParse({...envelope,body:{type:'play',game:crypto.randomUUID(),command:{id:crypto.randomUUID(),action:'e2e9',seq:0,ply:0}}}).success)
  assert(!wire.safeParse({...envelope,v:2}).success)
})
test('rejects wrong turn, illegal moves, replay, invalid sequence and impersonation',()=>{
  const p=new Position(5)
  const first={...makeCommand(p,'e2e4'),spent:480,by:'w'} as Step
  assert.throws(()=>validateOwner(first,'w'))
  validateOwner(first,'w',first)
  assert.throws(()=>p.apply({...first,by:'b'},5))
  assert.throws(()=>p.apply({...first,action:'e2e5'},5))
  assert.throws(()=>p.apply({...first,seq:3},5))
  assert.throws(()=>p.apply({...first,ply:3},5))
  assert.throws(()=>p.apply({...first,action:'e2e4q'},5))
  p.apply(first,5)
  assert.throws(()=>p.apply(first,5))
  assert.equal(p.clocks.w,299520)
  assert.equal(new Position(5,[first]).chess.fen(),p.chess.fen())
})
test('checkmate ends play',()=>{
  const p=game(['f2f3','e7e5','g2g4','d8h4'])
  assert.equal(p.result,'Black wins by checkmate')
  assert.throws(()=>p.apply({...makeCommand(p,'e2e4'),by:'w',spent:0},0))
})
test('castling, en passant and promotion',()=>{
  const a=game(['e2e4','e7e5','g1f3','b8c6','f1e2','g8f6','e1g1'])
  assert.equal(a.chess.get('f1')?.type,'r')
  const b=game(['e2e4','a7a6','e4e5','d7d5','e5d6'])
  assert.equal(b.chess.get('d5'),undefined)
  for(const promo of ['q','r','b','n']){
    const p=new Position(0)
    p.chess=new Chess('7k/P7/8/8/8/8/8/6K1 w - - 0 1')
    p.apply({...makeCommand(p,'a7a8'+promo),by:'w',spent:0},0)
    assert.equal(p.chess.get('a8')?.type,promo)
  }
})
test('repetition, stalemate, insufficient material and fifty moves',()=>{
  const repeat=game(Array(2).fill(['g1f3','g8f6','f3g1','f6g8']).flat())
  assert.match(repeat.result,/repetition/)
  assert.match(outcome(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')),/stalemate/)
  assert.match(outcome(new Chess('7k/8/6K1/8/8/8/8/8 b - - 0 1')),/insufficient/)
  assert.match(outcome(new Chess('7k/8/6K1/8/8/8/8/R7 b - - 100 59')),/fifty/)
})
test('clock flags, draw offers and resignation',()=>{
  const p=new Position(5)
  const flag={...makeCommand(p,'flag'),by:'w',spent:300000} as Step
  assert.throws(()=>p.apply({...flag,spent:9999},5))
  p.apply(flag,5)
  assert.equal(p.result,'Black wins on time')
  const g=new Position(0)
  const act=(action:string,by:'w'|'b')=>g.apply({...makeCommand(g,action),by,spent:0},0)
  act('offer','b')
  assert.throws(()=>act('draw','b'))
  act('decline','w')
  act('offer','w')
  act('draw','b')
  assert.equal(g.result,'Draw by agreement')
  assert.equal(game(['resign']).result,'Black wins by resignation')
})
