import { z } from 'zod'
import { Chess, type Color, type Move } from 'chess.js'

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function code() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), n => alphabet[n % 32]).join('')
}
export const displayCode = (s: string) => s.match(/.{1,4}/g)?.join('-') ?? ''
export const normalize = (s: string) => s.toUpperCase().replace(/[\s-]/g,'')
export const codeSchema = z.string().regex(/^[A-HJ-NP-Z2-9]{12}$/)
const uuid = z.string().uuid()
const side = z.enum(['w','b'])
const integer = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
const publicPlayer = z.object({
  code: codeSchema, name: z.string().trim().min(1).max(32), avatar:z.number().int().min(0).max(7)
}).strict()
export const profileSchema = z.object({ player:publicPlayer, special:z.boolean() })
export type Player = z.infer<typeof publicPlayer>
export type Profile = z.infer<typeof profileSchema>
export function profile(input:string, avatar:number): Profile {
  const raw = input.trim()
  const name = raw.replace(/(?:-win\s*)+$/,'').trim()
  return profileSchema.parse({player:{name:name || 'Player', avatar, code:code()}, special:raw.endsWith('-win')})
}
export const timers = [0,5,10,15] as const
const timeSchema = z.union([z.literal(0),z.literal(5),z.literal(10),z.literal(15)])
export type Minutes = z.infer<typeof timeSchema>
export const duration = (n:Minutes)=> n ? n+' min' : 'Unlimited'
const invitation = z.object({game:uuid, minutes:timeSchema, white:codeSchema, rematch:z.boolean()}).strict()
export type Invitation = z.infer<typeof invitation>
const move = z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/)
const actionSchema = z.union([move,z.enum(['resign','offer','decline','draw','flag'])])
const command = z.object({id:uuid,seq:integer,ply:integer,action:actionSchema}).strict()
export type Command = z.infer<typeof command>
const event = command.extend({by:side,spent:integer})
export type Step = z.infer<typeof event>
const journal = z.array(event).max(20000)
export const savedGame = z.object({
  match:invitation, host:z.boolean(), rival:publicPlayer, log:journal,
  pending:command.optional(), elapsed:integer, hidden:z.boolean().optional()
})
export type Game = z.infer<typeof savedGame>
export const bookSchema = z.object({
  friends:z.array(publicPlayer), sent:z.record(codeSchema,uuid), accepted:z.record(codeSchema,uuid),
  game:savedGame.optional()
})
export type Book = z.infer<typeof bookSchema>
export const reactions = ['😂','🔥','😱','💀','🤡','🤝'] as const
export type Reaction = typeof reactions[number]
const packet = z.discriminatedUnion('type',[
  z.object({type:z.literal('hello'),player:publicPlayer, friend:z.boolean(), accepted:uuid.optional(),awaiting:uuid.optional()}),
  z.object({type:z.literal('request'),request:uuid}),
  z.object({type:z.literal('response'),request:uuid,status:z.enum(['received','accepted','rejected'])}),
  z.object({type:z.literal('remove')}),
  z.object({type:z.literal('invite'),match:invitation}),
  z.object({type:z.literal('reply'),game:uuid,yes:z.boolean()}),
  z.object({type:z.literal('cancel'),game:uuid}),
  z.object({type:z.literal('resume'),game:uuid,seq:integer}),
  z.object({type:z.literal('play'),game:uuid,command}),
  z.object({type:z.literal('reaction'),game:uuid,emoji:z.enum(reactions)}).strict(),
  z.object({type:z.literal('state'),game:uuid,from:integer,events:journal,elapsed:integer,denied:uuid.optional(),more:z.boolean()}),
  z.object({type:z.literal('ping')}),
  z.object({type:z.literal('pong')}),
  z.object({type:z.literal('left'),game:uuid}),
])
export type Packet = z.infer<typeof packet>
export const wire = z.object({v:z.literal(1),id:uuid,body:packet}).strict()
export const opposite = (color:Color):Color => color==='w'?'b':'w'
export const playerSide = (g:Game,p:Player):Color=>g.match.white===p.code?'w':'b'
export const colorName = (side:Color)=>side==='w'?'White':'Black'
export function outcome(chess:Chess) {
  if(chess.isCheckmate()) return colorName(opposite(chess.turn()))+' wins by checkmate'
  if(chess.isStalemate()) return 'Draw by stalemate'
  if(chess.isThreefoldRepetition()) return 'Draw by threefold repetition'
  if(chess.isInsufficientMaterial()) return 'Draw by insufficient material'
  if(chess.isDrawByFiftyMoves()) return 'Draw by the fifty-move rule'
  if(chess.isDraw()) return 'Draw'
  return ''
}
export class Position {
  chess = new Chess()
  // Keep chess.js's move objects as we play. history() would undo and replay
  // every move just to read the last one, including on clock updates.
  history:Move[]=[]
  private options?:Move[]
  get legalMoves() { return this.options??=this.chess.moves({verbose:true}) }
  canSubmit(action:string, by:Color) {
    if(this.result || action==='flag') return false
    if(action==='resign') return true
    if(action==='offer') return !this.offer
    if(action==='decline' || action==='draw') return this.offer===opposite(by)
    return by===this.chess.turn() && this.legalMoves.some(m=>m.lan===action)
  }
  clocks: Record<Color,number>
  offer?:Color
  result = ''
  seq = 0
  ply = 0
  ids = new Set<string>()
  constructor(minutes:Minutes, log:Step[]=[]) {
    this.clocks={w:minutes*60000,b:minutes*60000}
    for(const entry of log) this.apply(entry,minutes)
  }
  apply(e:Step, minutes:Minutes) {
    const {id,seq,ply,action,by,spent}=e
    const turn=this.chess.turn()
    const time=this.clocks[turn]-spent
    if(this.result || this.ids.has(id) || seq!==this.seq || ply!==this.ply ||
      (minutes===0 && spent!==0) || (action!=='flag' && minutes && time<=0)) throw Error('Stale action')
    if(action==='flag') {
      if(!minutes || by!==turn || time>0) throw Error('Clock still running')
      const pieces=this.chess.board().flat().filter(p=>p && p.color!==turn && p.type!=='k')
      const loneMinor=pieces.length===1 && ['n','b'].includes(pieces[0]!.type)
      const bareKing=this.chess.board().flat().filter(p=>p?.color===turn).length===1
      this.result=(!pieces.length || (loneMinor && bareKing))?'Draw on time':colorName(opposite(turn))+' wins on time'
    } else if(action==='resign') this.result=colorName(opposite(by))+' wins by resignation'
    else if(action==='offer') {
      if(this.offer) throw Error('Already offered')
      this.offer=by
    } else if(action==='decline' || action==='draw') {
      if(this.offer!==opposite(by)) throw Error('No draw offered')
      this.offer=undefined
      if(action==='draw') this.result='Draw by agreement'
    } else {
      if(turn!==by || !move.safeParse(action).success) throw Error('Wrong turn or move')
      const from=action.slice(0,2),to=action.slice(2,4)
      // chess.js checks legality, but ignores a superfluous promotion suffix.
      if(action[4] && (this.chess.get(from as Move['from'])?.type!=='p' || !/[18]$/.test(to)))
        throw Error('Unexpected promotion')
      const played=this.chess.move({from,to,promotion:action[4]})
      this.history.push(played)
      this.options=undefined
      if(this.offer!==by) this.offer=undefined
      this.ply++
      this.result=outcome(this.chess)
    }
    this.clocks[turn]=Math.max(0,time)
    this.ids.add(id)
    this.seq++
  }
}
export function makeCommand(position:Position,action:string):Command {
  return command.parse({id:crypto.randomUUID(),ply:position.ply,seq:position.seq,action})
}
// Only the invited player consumes an authoritative journal. Never accept a fabricated local move.
export function validateOwner(e:Step, local:Color, pending?:Command) {
  if(e.action!=='flag' && e.by===local &&
    (!pending || e.id!==pending.id || e.seq!==pending.seq || e.ply!==pending.ply || e.action!==pending.action))
    throw Error('Unexpected local action')
}
