import {admin} from '../../../lib/tat'
import {supabaseAdminRequest as db} from '../../../lib/supabase'
export async function GET(){
 if(!await admin())return new Response(null,{status:401})
 const rows:{client_id:string;id:string;body:string;sent_at:string;seen:boolean}[]=await (await db('/rest/v1/member_preview_items?select=client_id,id,body,sent_at,seen&kind=eq.request&sender=eq.client&order=sent_at.desc&limit=100')).json()
 if(!rows.length)return Response.json([])
 const members:{id:string;name:string;case_no:string;linked_case:string|null}[]=await (await db('/rest/v1/aude_members?select=id,name,case_no,linked_case&id=in.('+rows.map(r=>r.client_id).join(',')+')')).json()
 return Response.json(rows.flatMap(r=>{
  const m=members.find(v=>v.id===r.client_id)
  return m?[{id:r.id,member:m.id,name:m.name,date:r.sent_at,code:m.case_no,kind:r.body.startsWith('개인상담')?'상담 신청':'심리검사 신청',fresh:!r.seen,status:m.linked_case?'등록':'확인'}]:[]
 }),{headers:{'Cache-Control':'private, no-store'}})
}
