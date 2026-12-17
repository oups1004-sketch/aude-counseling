import {admin} from '../../../lib/tat'
import {supabaseAdminRequest as db} from '../../../lib/supabase'
export async function GET(){
 if(!await admin())return new Response(null,{status:401})
 const count=async(path:string)=>{const r=await db('/rest/v1/'+path+'&limit=1',{headers:{Prefer:'count=exact'}});const n=Number(r.headers.get('content-range')?.split('/')[1]);if(!Number.isFinite(n))throw Error();return n}
 try{const [members,messages,stories]=await Promise.all([count('aude_members?select=id&withdrawn_at=is.null'),count('member_preview_items?select=id&kind=eq.chat&sender=eq.client&seen=is.false'),count('story_submissions?select=id&and=(or(data->>reviewedAt.is.null,data->>reviewedAt.eq.),or(data->>replyStatus.is.null,data->>replyStatus.eq.'+encodeURIComponent('미답장')+'))&status=neq.'+encodeURIComponent('연락 완료')).catch(()=>null)]);return Response.json({members,messages,stories},{headers:{'Cache-Control':'private, no-store'}})}catch{return new Response(null,{status:503})}
}
