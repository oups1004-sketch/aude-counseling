// Only a wake-up signal crosses Realtime. Authenticated reads fetch message text.
export function listen(signal:string,refresh:()=>void){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
 if(!url||!key)return
 let stopped=false,ws:WebSocket|undefined,timer:number,beat:number,seq=0,delay=1500
 const topic='realtime:aude-'+signal
 function connect(){
 if(stopped)return
 ws=new WebSocket(url!.replace(/^https:/,'wss:')+'/realtime/v1/websocket?apikey='+encodeURIComponent(key!)+'&vsn=1.0.0')
 const sock=ws
 function send(event:string,payload:object,room=topic){
 if(sock.readyState===1)sock.send(JSON.stringify({topic:room,event,payload,ref:String(++seq)}))
 }
 sock.onopen=()=>{send('phx_join',{config:{broadcast:{self:false,ack:false},presence:{enabled:false},postgres_changes:[],private:false}})
 beat=window.setInterval(()=>send('heartbeat',{},'phoenix'),25000)}
 sock.onmessage=e=>{try{const m=JSON.parse(e.data);if(m.topic!==topic)return
 if(m.event==='phx_reply'&&m.payload?.status==='ok'){delay=1500;refresh()}
 if(m.event==='broadcast'&&m.payload?.event==='refresh')refresh()
 }catch{}}
 sock.onclose=()=>{clearInterval(beat);if(!stopped){timer=window.setTimeout(connect,delay);delay=Math.min(30000,delay*2)}}
 }
 connect()
 return ()=>{stopped=true;clearInterval(beat);clearTimeout(timer);ws?.close()}
}
