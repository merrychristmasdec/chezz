import { Network, type Listener } from './network.ts'
import { loadBook, save } from './storage.ts'
import { Position, playerSide, makeCommand, validateOwner, opposite, codeSchema, normalize,
  type Book, type Invitation, type Packet, type Player, type Minutes, type Command, type Step, type Reaction } from './model.ts'

type Invite={player:Player, match:Invitation, until:number}
type Request={player:Player, request:string}
type ReactionListener=(local:boolean,emoji:Reaction)=>void
export const reactionDelay=1200
const now=()=>Date.now()

export class Session implements Listener {
  me:Player
  book:Book
  network:Network
  connection='Connecting…'
  peers=new Map<string,Player>()
  online=new Set<string>()
  requests=new Map<string,Request>()
  seeking=new Map<string,number>()
  delivered=new Set<string>()
  incoming?:Invite
  outgoing?:Invite
  position=new Position(0)
  synced=false
  problem=''
  toast=''
  revision=0
  private subscribers=new Set<()=>void>()
  private started=0
  private nextDial=0
  private nextSync=0
  private interval?:number
  private toastTimer?:number
  private reactionListeners=new Set<ReactionListener>()
  private nextReaction=0
  private nextIncoming=0

  constructor(me:Player) {
    this.me=me
    this.book=loadBook(me.code)
    this.network=new Network(me.code,this)
    const g=this.book.game
    if(g) {
      try {this.position=new Position(g.match.minutes,g.log)}
      catch {this.book.game=undefined;this.toast='The saved match could not be read.'}
    }
  }
  subscribe=(f:()=>void)=>{this.subscribers.add(f);return ()=>{this.subscribers.delete(f)}}
  snapshot=()=>this.revision
  refresh=()=>{this.revision++;this.subscribers.forEach(f=>f())}
  private checkpoint=()=>{
    const problem=this.problem
    if(!save(this.me.code,this.book)) this.problem='Storage full. This game may not survive a reload.'
    if(this.problem!==problem) this.refresh()
  }
  persist=()=>{
    this.checkpoint()
    this.refresh()
  }
  notify=(s:string)=>{
    this.toast=s
    window.clearTimeout(this.toastTimer)
    this.toastTimer=window.setTimeout(()=>{this.toast='';this.refresh()},4500)
    this.refresh()
  }
  start=()=>{
    this.network.start()
    this.interval=window.setInterval(this.tick,250)
    window.addEventListener('pagehide',this.leave)
    window.addEventListener('pageshow',this.returned)
    return ()=>{
      window.clearInterval(this.interval)
      window.clearTimeout(this.toastTimer)
      window.removeEventListener('pagehide',this.leave)
      window.removeEventListener('pageshow',this.returned)
      this.leave()
    }
  }
  private leave=()=>{if(this.synced)this.pause();this.network.stop()}
  private returned=(e:PageTransitionEvent)=>{if(e.persisted)this.network.start()}
  get game(){return this.book.game}
  get playing(){return !!this.game && !this.position.result}
  get rival(){return this.game?.rival.code}
  friend=(code:string)=>this.book.friends.find(f=>f.code===code)
  private send=(code:string,body:Packet)=>this.network.send(code,body)
  // Reactions are ephemeral and never enter the clock or move journal.
  onReaction=(f:ReactionListener)=>{
    this.reactionListeners.add(f)
    return ()=>{this.reactionListeners.delete(f)}
  }
  react=(emoji:Reaction)=>{
    const g=this.game
    if(!g || !this.playing || !this.synced || now()<this.nextReaction) return false
    if(!this.send(g.rival.code,{type:'reaction',game:g.match.game,emoji})) {
      this.notify('Couldn’t send that reaction.')
      return false
    }
    this.nextReaction=now()+reactionDelay
    this.reactionListeners.forEach(f=>f(true,emoji))
    return true
  }
  private tick=()=>{
    const t=now()
    if(t>this.nextDial && this.connection==='Online') {
      this.nextDial=t+8000
      for(const f of this.book.friends) if(!this.online.has(f.code)) this.network.dial(f.code)
    }
    for(const [code,deadline] of this.seeking) if(t>deadline) this.failed(code)
    if(this.incoming && this.incoming.until<t) {this.incoming=undefined;this.notify('Invitation expired.')}
    if(this.outgoing && this.outgoing.until<t) {this.cancel();this.notify('Invitation expired.')}
    const g=this.game
    if(!g || !this.synced || !g.host || !this.playing) return
    if(g.match.minutes && this.remaining(this.position.chess.turn())<=0) {
      this.commit(makeCommand(this.position,'flag'),this.position.chess.turn())
    } else if(g.match.minutes && t>this.nextSync) {
      this.nextSync=t+3000
      this.flush()
      this.sync(this.position.seq)
      this.checkpoint()
    }
  }
  status=(status:string)=>{
    this.connection=status
    this.nextDial=0
    this.refresh()
  }
  opened=(code:string)=>{
    this.send(code,{type:'hello',player:this.me,friend:!!this.friend(code),accepted:this.book.accepted[code],awaiting:this.book.sent[code]})
  }
  closed=(code:string)=>{
    this.peers.delete(code)
    this.online.delete(code)
    this.requests.delete(code)
    this.delivered.delete(code)
    if(this.seeking.has(code)) this.failed(code)
    if(this.incoming?.player.code===code) this.incoming=undefined
    if(this.outgoing?.player.code===code) {this.outgoing=undefined;this.notify('Your friend disconnected.')}
    if(code===this.rival) this.pause()
    this.refresh()
  }
  private failed(code:string) {
    this.seeking.delete(code)
    this.notify('No delivery confirmation. Check the code and ask your friend to open CHEZZ.')
  }
  request=(input:string)=>{
    const code=normalize(input)
    if(!codeSchema.safeParse(code).success) return this.notify('Enter all 12 letters and numbers from your friend’s code.')
    if(code===this.me.code) return this.notify('That’s you. Nice try, champ.')
    if(this.friend(code)) return this.notify('You’re already friends.')
    if(this.requests.has(code)) return this.notify('They already sent you a request. Check below.')
    if(this.connection!=='Online') return this.notify('Connect to the internet first. No request was sent.')
    if(this.seeking.has(code) || this.delivered.has(code)) return this.notify('Waiting for this friend to respond.')
    this.seeking.set(code,now()+13000)
    this.book.sent[code]??=crypto.randomUUID()
    this.persist()
    if(this.peers.has(code)) this.sendRequest(code)
    else this.network.dial(code)
  }
  private sendRequest(code:string) {
    this.send(code,{type:'request',request:this.book.sent[code]})
  }
  respond=(code:string,yes:boolean)=>{
    const req=this.requests.get(code)
    if(!req) return
    if(!this.send(code,{type:'response',request:req.request,status:yes?'accepted':'rejected'})) return this.failed(code)
    this.requests.delete(code)
    if(yes) {
      this.book.accepted[code]=req.request
      this.add(req.player)
    } else this.refresh()
  }
  private add(player:Player) {
    const {code}=player
    if(!this.friend(code)) this.book.friends.push(player)
    this.seeking.delete(code)
    this.delivered.delete(code)
    this.requests.delete(code)
    delete this.book.sent[code]
    this.online.add(code)
    this.persist()
  }
  remove=(code:string,tell=true)=>{
    if(this.rival===code && this.playing) return
    if(tell) this.send(code,{type:'remove'})
    this.book.friends=this.book.friends.filter(f=>f.code!==code)
    delete this.book.accepted[code]
    delete this.book.sent[code]
    this.online.delete(code)
    if(this.incoming?.player.code===code) this.incoming=undefined
    if(this.outgoing?.player.code===code) this.outgoing=undefined
    this.persist()
  }
  challenge=(player:Player,minutes:Minutes,rematch=false)=>{
    if(!this.online.has(player.code) || this.outgoing || this.incoming || this.playing) return this.notify('Your friend is unavailable right now.')
    const white=crypto.getRandomValues(new Uint8Array(1))[0]%2 ?this.me.code:player.code
    const match={game:crypto.randomUUID(),minutes,white,rematch}
    if(!this.send(player.code,{type:'invite',match})) return this.notify('Invitation couldn’t be sent.')
    this.outgoing={player,match,until:now()+60000}
    this.refresh()
  }
  cancel=()=>{
    if(this.outgoing) this.send(this.outgoing.player.code,{type:'cancel',game:this.outgoing.match.game})
    this.outgoing=undefined
    this.refresh()
  }
  reply=(yes:boolean)=>{
    const invite=this.incoming
    if(!invite) return
    this.incoming=undefined
    if(!this.send(invite.player.code,{type:'reply',game:invite.match.game,yes})) return this.notify('Your friend went offline.')
    if(yes) this.begin(invite,false)
    this.refresh()
  }
  private begin({player,match}:Invite,host:boolean) {
    this.nextReaction=this.nextIncoming=0
    this.book.game={host,match,rival:player,log:[],elapsed:0}
    this.position=new Position(match.minutes)
    this.synced=false
    this.toast=''
    this.persist()
    this.resume()
  }
  private resume() {
    const g=this.game
    if(!g || !this.online.has(g.rival.code)) return
    this.send(g.rival.code,{type:'resume',game:g.match.game,seq:this.position.seq})
  }
  private flush() {
    if(this.game && this.started) {
      this.game.elapsed=this.elapsed()
      this.started=now()
    }
  }
  private elapsed() {
    return (this.game?.elapsed??0)+(this.started?Math.max(0,now()-this.started):0)
  }
  remaining=(color:'w'|'b')=>Math.max(0,this.position.clocks[color]-(this.position.chess.turn()===color?this.elapsed():0))
  private pause() {
    this.flush()
    this.started=0
    this.synced=false
    this.persist()
  }
  private sync(from:number,denied?:string) {
    const g=this.game!
    // PeerJS JSON frames have a size limit. Chunk a long recovery journal.
    for(let start=from;start<=g.log.length;start+=64) {
      const events=g.log.slice(start,start+64)
      const more=start+events.length<g.log.length
      if(!this.send(g.rival.code,{type:'state',game:g.match.game,from:start,events,elapsed:this.elapsed(),denied,more})){
        this.pause()
        break
      }
      if(!more) break
    }
  }
  action=(action:string)=>{
    const g=this.game
    if(!g || !this.synced || g.pending || !this.playing || action==='flag') return
    const side=playerSide(g,this.me)
    const command=makeCommand(this.position,action)
    if(g.host) this.commit(command,side)
    else {
      if(!this.position.canSubmit(action,side)) return this.notify('That move isn’t legal.')
      g.pending=command
      this.persist()
      if(!this.send(g.rival.code,{type:'play',game:g.match.game,command})) this.pause()
    }
  }
  private commit(command:Command,by:'w'|'b'):void {
    const g=this.game!
    const turn=this.position.chess.turn()
    const spent=g.match.minutes?this.elapsed():0
    if(!this.playing)return
    if(g.match.minutes && spent>=this.position.clocks[turn] && command.action!=='flag')
      return this.commit(makeCommand(this.position,'flag'),turn)
    const event:Step={...command,by,spent}
    try {this.position.apply(event,g.match.minutes)}
    catch {
      if(by===playerSide(g,this.me)) this.notify('That move isn’t available.')
      else this.sync(Math.min(command.seq,this.position.seq),command.id)
      return
    }
    g.log.push(event)
    g.elapsed=0
    this.started=this.playing && g.match.minutes?now():0
    this.persist()
    this.sync(event.seq)
  }
  private receiveState(p:Extract<Packet,{type:'state'}>) {
    const g=this.game!
    if(g.host || p.from+p.events.length<this.position.seq) return
    if(p.from>this.position.seq) {this.resume();return}
    const tail=p.events.slice(this.position.seq-p.from)
    const clockOnly=this.synced && !tail.length && !g.pending && !p.denied
    if(tail.length) {
      try {
        for(const e of tail) {
          validateOwner(e,playerSide(g,this.me),g.pending)
          this.position.apply(e,g.match.minutes)
        }
        g.log.push(...tail)
        g.pending=undefined
      } catch {
        // Rebuild only to undo a bad batch. No partial progress is saved.
        this.position=new Position(g.match.minutes,g.log)
        this.pause()
        this.notify('Game history disagrees. Moves paused.')
        return
      }
    }
    if(p.more){this.pause();return}
    if(p.denied && p.denied===g.pending?.id) {g.pending=undefined;this.notify('Position changed. Try again.')}
    g.elapsed=Math.min(p.elapsed,this.position.clocks[this.position.chess.turn()])
    this.started=this.playing && g.match.minutes?now():0
    this.synced=true
    if(g.pending) this.send(g.rival.code,{type:'play',game:p.game,command:g.pending})
    if(clockOnly) this.checkpoint()
    else this.persist()
  }
  dashboard=()=>{
    if(this.game && !this.playing) {
      this.game.hidden=true
      this.persist()
    }
  }
  abandon=()=>{
    const g=this.game
    if(!g || this.synced) return
    this.send(g.rival.code,{type:'left',game:g.match.game})
    this.book.game=undefined
    this.position=new Position(0)
    this.persist()
  }
  message=(code:string,p:Packet)=>{
    if(p.type==='hello') {
      if(p.player.code!==code) return
      this.peers.set(code,p.player)
      if(p.friend && p.accepted && p.accepted===this.book.sent[code]) this.add(p.player)
      if(this.friend(code)) {
        if(p.friend || (p.awaiting && this.book.accepted[code]===p.awaiting)) {
          this.online.add(code)
          this.resume()
         } else if(!p.awaiting || p.awaiting!==this.book.accepted[code]) this.remove(code,false)
      }
      if(this.seeking.has(code)) this.sendRequest(code)
      this.refresh()
      return
    }
    const player=this.peers.get(code)
    if(!player) return
    if(p.type==='request') {
      if(this.friend(code)) {
        this.book.accepted[code]=p.request
        this.online.add(code)
        this.send(code,{type:'response',request:p.request,status:'accepted'})
        this.persist()
      } else {
        this.requests.set(code,{player,request:p.request})
        this.send(code,{type:'response',request:p.request,status:'received'})
        this.refresh()
      }
      return
    }
    if(p.type==='response' && this.book.sent[code]===p.request) {
      this.seeking.delete(code)
      if(p.status==='accepted') {this.add(player);this.notify('You and '+player.name+' are friends!')}
      if(p.status==='received') {this.delivered.add(code);this.notify('Request received by '+player.name+'.')}
      if(p.status==='rejected') {
        delete this.book.sent[code]
        this.delivered.delete(code)
        this.persist()
        this.notify(player.name+' declined your request.')
      }
      return
    }
    if(!this.friend(code)) return
    if(p.type==='remove') {this.remove(code,false);return}
    if(!this.online.has(code)) return
    if(p.type==='invite') {
      if(![this.me.code,code].includes(p.match.white)) return
      if(this.outgoing?.player.code===code && this.me.code>code) this.cancel()
      if(this.playing || this.outgoing || this.incoming) this.send(code,{type:'reply',game:p.match.game,yes:false})
      else {this.incoming={player,match:p.match,until:now()+60000};this.refresh()}
      return
    }
    if(p.type==='cancel' && this.incoming?.player.code===code && this.incoming.match.game===p.game) {
      this.incoming=undefined;this.refresh();return
    }
    if(p.type==='reply' && this.outgoing?.player.code===code && this.outgoing.match.game===p.game) {
      const invite=this.outgoing
      this.outgoing=undefined
      if(p.yes) this.begin(invite,true)
      else this.notify('Your friend declined or is busy.')
      return
    }
    const g=this.game
    if(!('game' in p)) return
    if(!g || code!==this.rival || p.game!==g.match.game) {
      if(p.type==='resume') this.send(code,{type:'left',game:p.game})
      return
    }
    if(p.type==='reaction') {
      if(this.playing && this.synced && now()>=this.nextIncoming) {
        this.nextIncoming=now()+1000
        this.reactionListeners.forEach(f=>f(false,p.emoji))
      }
      return
    }
    if(p.type==='resume' && !g.host){
      if(!this.synced) this.resume()
      return
    }
    if(p.type==='resume' && g.host && p.seq<=g.log.length) {
      this.synced=true
      if(this.playing && !this.started && g.match.minutes) this.started=now()
      this.sync(p.seq)
      this.refresh()
    } else if(p.type==='state') this.receiveState(p)
    else if(p.type==='play' && g.host && this.synced && p.command.action!=='flag') {
      this.commit(p.command,opposite(playerSide(g,this.me)))
    } else if(p.type==='left' && this.playing) {
      this.pause()
      this.abandon()
      this.notify('Your friend left this match. No result recorded.')
    }
  }
}

