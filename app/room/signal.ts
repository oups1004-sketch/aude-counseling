// Broadcast is a hint only. Always load data through the authenticated route.
export function listen(signal:string,refresh:()=>void){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'')
 const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
 if(!url||!key||!signal)return
 const topic='realtime:aude-'+signal
 const endpoint=url.replace(/^https:/,'wss:')+'/realtime/v1/websocket?apikey='+encodeURIComponent(key)+'&vsn=1.0.0'
 let stopped=false,ws:WebSocket|undefined,seq=0,delay=1000
 let retry:number,beat:number,deadline:number,debounce:number
 function schedule(){
  if(stopped)return
  clearTimeout(retry)
  retry=window.setTimeout(connect,delay+Math.random()*300)
  delay=Math.min(30000,delay*2)
 }
 function connect(){
  if(stopped)return
  clearTimeout(retry)
  clearInterval(beat)
  clearTimeout(deadline)
  const old=ws
  ws=undefined
  old?.close()
  try{ws=new WebSocket(endpoint)}catch{schedule();return}
  const socket=ws
  let joined=false,waiting=''
  function send(event:string,payload:object,room=topic){
   const ref=String(++seq)
   if(socket.readyState===1)socket.send(JSON.stringify({topic:room,event,payload,ref}))
   return ref
  }
  deadline=window.setTimeout(()=>socket.close(),12000)
  socket.onopen=()=>{
   if(socket!==ws||stopped)return
   send('phx_join',{config:{broadcast:{self:false,ack:false},presence:{enabled:false},postgres_changes:[],private:false}})
   beat=window.setInterval(()=>{
    if(waiting){socket.close();return}
    waiting=send('heartbeat',{},'phoenix')
   },20000)
  }
  socket.onmessage=e=>{
   if(stopped||ws!==socket)return
   try{
    const m=JSON.parse(e.data)
    if(m.topic==='phoenix'&&m.ref===waiting){waiting='';return}
    if(m.topic!==topic)return
    if(m.event==='phx_error'||m.event==='phx_close'||m.event==='phx_reply'&&m.payload?.status!=='ok'){socket.close();return}
    if(m.event==='phx_reply'&&!joined){
     joined=true;delay=1000;clearTimeout(deadline);refresh()
    }
    if(joined&&m.event==='broadcast'&&m.payload?.event==='refresh'&&!debounce){
     debounce=window.setTimeout(()=>{debounce=0;if(!stopped)refresh()},90)
    }
   }catch{}
  }
  socket.onclose=()=>{
   if(socket!==ws)return
   clearTimeout(deadline);clearInterval(beat);schedule()
  }
 }
 function resume(){if(!document.hidden&&(!ws||ws.readyState>1))connect()}
 window.addEventListener('online',connect)
 document.addEventListener('visibilitychange',resume)
 connect()
 return ()=>{
  stopped=true
  window.removeEventListener('online',connect)
  document.removeEventListener('visibilitychange',resume)
  clearInterval(beat);clearTimeout(retry);clearTimeout(deadline);clearTimeout(debounce);ws?.close()
 }
}
