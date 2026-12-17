import {currentMember} from '../actions'
import {validId} from '../../lib/tat'
import {supabaseAdminRequest as db} from '../../lib/supabase'
export async function GET(req:Request){
 const member=await currentMember(),id=new URL(req.url).searchParams.get('id')||''
 if(!member?.linked_case||!validId(id))return new Response(null,{status:404})
 const [c]=await (await db('/rest/v1/counseling_requests?select=records:data->assessments&id=eq.'+member.linked_case)).json()
 const r=c?.records?.find((x:{id:string})=>x.id===id)
 const path=r?.resultFile?.path
 if(!path||r.deletedAt||path!==r.sharedPath||!path.startsWith(member.linked_case+'/'+id+'/')||!validId(path.split('/')[2]?.replace(/\.pdf$/,''))||path.split('/').length!==3)return new Response(null,{status:404})
 const file=await db('/storage/v1/object/authenticated/aude-assessment-private/'+path)
 return new Response(file.body,{headers:{'Content-Type':'application/pdf','Cache-Control':'private, no-store','Content-Disposition':'attachment; filename="result.pdf"','X-Content-Type-Options':'nosniff'}})
}
