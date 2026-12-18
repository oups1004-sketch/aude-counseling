import {sign} from './tat'

// Opaque topics carry no message, identity, file URL or client-supplied fields.
export const roomTopic=(key:string)=>sign('aude-chat-v2:'+key)
export const inboxTopic=()=>sign('aude-inbox-v2')
export async function wakeRoom(key:string,member:boolean){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'')
 const apikey=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
 if(!url||!apikey)return
 // Member conversations already notify the individual room via a database trigger.
 const signals=[member?inboxTopic():roomTopic(key)]
 try{
  const response=await fetch(url+'/realtime/v1/api/broadcast',{
   method:'POST',cache:'no-store',signal:AbortSignal.timeout(3500),
   headers:{apikey,'Content-Type':'application/json'},
   body:JSON.stringify({messages:signals.map(s=>({topic:'aude-'+s,event:'refresh',payload:{},private:false}))})
  })
  if(!response.ok)console.warn('Realtime broadcast failed',response.status)
 }catch{console.warn('Realtime broadcast unavailable')}
}
