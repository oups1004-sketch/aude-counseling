import {inboxTopic} from '../../../lib/room-events'
import {admin} from '../../../lib/tat'
import {supabaseAdminRequest as db} from '../../../lib/supabase'
export async function GET(req:Request){
 if(!await admin())return new Response(null,{status:401})
 const count=new URL(req.url).searchParams.has('count')
 const path=count?'member_preview_items?select=id&kind=eq.chat&sender=eq.client&seen=is.false&limit=1':'aude_threads?select=*&order=updated_at.desc&limit=1000'
 const r=await db('/rest/v1/'+path,{headers:{Prefer:'count=exact'}})
 return Response.json(count?Number(r.headers.get('content-range')?.split('/')[1])||0:await r.json(),{headers:{'Cache-Control':'private, no-store',...(!count?{'X-Room-Signal':inboxTopic()}:{})}})
}
