// Integration transport for machines with all network sockets disabled.
// A browser-test-only alias. This exercises the real Network class, packet
// validation, storage, UI and workers. It cannot certify ICE or PeerJS.
class Emitter {
  events={}
  on(type,fn){(this.events[type]??=[]).push(fn)}
  emit(type,payload){this.events[type]?.forEach(fn=>fn(payload))}
}
class Link extends Emitter {
  constructor(parent,peer,id){
    super()
    Object.assign(this,{parent,peer,id,open:false})
    parent.links.set(id,this)
  }
  start(){this.open=true;this.emit('open')}
  send(body){this.parent.post(this,'data',body)}
  close(silent=false){
    if(!this.parent.links.delete(this.id))return
    if(!silent)this.parent.post(this,'close')
    this.open=false
    this.emit('close')
  }
}
export class Peer extends Emitter {
  links=new Map()
  constructor(id){
    super()
    const ws=this.ws=new WebSocket('wss://chezz.test/peerjs?id='+id)
    ws.onmessage=({data})=>{
      const {type,src,channel,body}=JSON.parse(data)
      const link=this.links.get(channel)
      if(type==='OPEN'){this.open=true;this.emit('open')}
      if(type==='connect'){
        const inLink=new Link(this,src,channel)
        this.emit('connection',inLink)
        this.post(inLink,'ready')
        inLink.start()
      }
      if(type==='ready')link?.start()
      if(type==='data')link?.emit('data',body)
      if(type==='close')link?.close(true)
      if(type==='EXPIRE')this.emit('error',{type:'peer-unavailable',message:src})
    }
  }
  post(link,type,body){
    if(this.ws.readyState===1)this.ws.send(JSON.stringify({type,channel:link.id,dst:link.peer,body}))
  }
  connect(id){
    const link=new Link(this,id,crypto.randomUUID())
    this.post(link,'connect')
    return link
  }
  destroy(){
    for(const link of this.links.values()) link.close()
    this.ws.close()
    this.destroyed=true
  }
}
