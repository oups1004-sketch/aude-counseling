import {admin} from '../../../lib/tat'
import {supabaseAdminRequest as db} from '../../../lib/supabase'
export async function GET(request:Request){
 if(!await admin())return new Response(null,{status:401})
 const headers={'Cache-Control':'private, no-store'}
 const base='/rest/v1/aude_request_queue?'
 if(new URL(request.url).searchParams.has('count')){
  const res=await db(base+'select=id&state=eq.'+encodeURIComponent('신규')+'&limit=1',{headers:{Prefer:'count=exact'}})
  return Response.json(Number(res.headers.get('content-range')?.split('/')[1])||0,{headers})
 }
 const rows:{id:string;client_id:string;name:string;case_no:string;sent_at:string;body:string;state:string}[]=await (await db(base+'select=*&order=sent_at.desc&limit=100')).json()
 return Response.json(rows.map(r=>({id:r.id,member:r.client_id,name:r.name,date:r.sent_at,code:r.case_no,kind:r.body.startsWith('개인상담')?'상담 신청':'심리검사 신청',fresh:r.state==='신규',status:r.state})),{headers})
}
