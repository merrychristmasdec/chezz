import { Peer, type DataConnection, type PeerOptions } from 'peerjs'
import { codeSchema, wire, type Packet } from './model.ts'

type Link = { channel: DataConnection, last: number, outbound: boolean, ready:boolean }
const prefix='chezz-v1-'
const peerId=(code:string)=>prefix+code.toLowerCase()
export interface Listener {
  status: (message:string)=>void
  opened: (code:string)=>void
  closed: (code:string)=>void
  message: (code:string,data:Packet)=>void
}
// Presence is a live reliable data channel plus heartbeat, never a cached status.
export class Network {
  private peer?: Peer
  private links=new Map<string,Link>()
  private seen=new Set<string>()
  private timer?:number
  private retry?:number
  private stopped=false
  private me:string
  private listener:Listener
  constructor(me:string,listener:Listener) {
    this.me=me
    this.listener=listener
  }
  start() {
    this.stopped=false
    window.addEventListener('online',this.connect)
    window.addEventListener('offline',this.offline)
    this.timer=window.setInterval(()=>{
      for(const [code,link] of this.links) {
        if(Date.now()-link.last>(link.ready?14000:11000)) this.drop(code,link)
        else if(link.ready) this.send(code,{type:'ping'})
      }
    },4000)
    this.connect()
  }
  private offline=()=>{
    this.listener.status('Offline • Internet required')
    this.shutdown()
  }
  private shutdown() {
    window.clearTimeout(this.retry)
    for(const [code,link] of this.links) this.drop(code,link)
    const old=this.peer
    this.peer=undefined
    old?.destroy()
  }
  stop() {
    this.stopped=true
    window.removeEventListener('online',this.connect)
    window.removeEventListener('offline',this.offline)
    window.clearInterval(this.timer)
    this.shutdown()
  }
  private schedule=(msg:string)=>{
    this.listener.status(msg)
    window.clearTimeout(this.retry)
    if(!this.stopped) this.retry=window.setTimeout(this.connect,6500)
  }
  connect=()=>{
    if(this.stopped) return
    if(!navigator.onLine) return this.offline()
    if(this.peer?.open) return
    this.listener.status('Connecting…')
    if(this.peer?.disconnected && !this.peer.destroyed) {
      try {this.peer.reconnect();return} catch { this.shutdown() }
    }
    const options:PeerOptions={debug:0}
    if(import.meta.env.VITE_PEER_HOST) Object.assign(options,{
      host:import.meta.env.VITE_PEER_HOST,port:Number(import.meta.env.VITE_PEER_PORT||443),
      path:import.meta.env.VITE_PEER_PATH||'/',secure:import.meta.env.VITE_PEER_SECURE!=='false'
    })
    if(import.meta.env.VITE_ICE_SERVERS) {
      try {options.config={iceServers:JSON.parse(import.meta.env.VITE_ICE_SERVERS)}} catch {this.listener.status('Invalid ICE configuration');return}
    }
    const peer=new Peer(peerId(this.me),options)
    this.peer=peer
    peer.on('open',()=>{if(peer===this.peer) {window.clearTimeout(this.retry);this.listener.status('Online')}})
    peer.on('connection',c=>{if(peer===this.peer) this.attach(c,false);else c.close()})
    peer.on('disconnected',()=>{if(peer===this.peer) this.schedule('Reconnecting…')})
    peer.on('error',e=>{
      if(peer!==this.peer) return
      if(e.type==='peer-unavailable') {
        for(const [code,link] of this.links) if(!link.ready && e.message.toLowerCase().includes(peerId(code))) this.drop(code,link)
        return
      }
      if(e.type==='webrtc') return
      this.schedule(e.type==='unavailable-id'?'Code in use • Close other tabs':'Signaling unavailable • Retrying…')
    })
  }
  dial(code:string) {
    if(code===this.me || !this.peer?.open || this.links.has(code)) return
    try {
      const c=this.peer.connect(peerId(code),{reliable:true,serialization:'json'})
      if(c) this.attach(c,true)
    } catch {this.listener.closed(code)}
  }
  private drop(code:string,link:Link) {
    if(this.links.get(code)!==link) return
    this.links.delete(code)
    link.channel.close()
    this.listener.closed(code)
  }
  private attach(channel:DataConnection,outbound:boolean) {
    const code=channel.peer.slice(prefix.length).toUpperCase()
    if(channel.peer!==peerId(code) || !codeSchema.safeParse(code).success || code===this.me) return channel.close()
    const existing=this.links.get(code)
    if(existing) {
      // If both friends dial simultaneously, both retain the smaller code's channel.
      const simultaneous=existing.outbound!==outbound && (!existing.ready || Date.now()-existing.last<800)
      if(simultaneous && existing.outbound===(this.me<code)) return channel.close()
      // A refreshed tab can redial before the old ICE session reports closed.
      this.links.delete(code)
      existing.channel.close()
      if(existing.ready) this.listener.closed(code)
    }
    const link={channel,last:Date.now(),outbound,ready:false}
    this.links.set(code,link)
    const close=()=>this.drop(code,link)
    channel.on('error',close)
    channel.on('close',close)
    channel.on('open',()=>{
      if(this.links.get(code)!==link) return
      link.ready=true
      link.last=Date.now()
      this.listener.opened(code)
    })
    channel.on('data',raw=>{
      if(this.links.get(code)!==link) return
      const decoded=wire.safeParse(raw)
      if(!decoded.success) return
      const {id,body}=decoded.data
      if(this.seen.has(id)) return
      this.seen.add(id)
      if(this.seen.size>2048) this.seen.delete(this.seen.values().next().value!)
      link.last=Date.now()
      if(body.type==='ping') this.send(code,{type:'pong'})
      else if(body.type!=='pong') this.listener.message(code,body)
    })
  }
  send(code:string,body:Packet) {
    const link=this.links.get(code)
    if(!link?.ready || !link.channel.open) return false
    try {
      link.channel.send({v:1,id:crypto.randomUUID(),body})
      return true
    } catch {this.drop(code,link);return false}
  }
}
