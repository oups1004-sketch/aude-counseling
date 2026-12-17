import {currentMember} from '../../../account/actions'
import {admin,validId} from '../../../lib/tat'
import {supabaseAdminRequest as db} from '../../../lib/supabase'
export async function GET(req:Request){
 const q=new URL(req.url).searchParams,mid=q.get('member')||'',id=q.get('id')||''
 if(!validId(id)||!validId(mid)||(!await admin()&&(await currentMember())?.id!==mid))return new Response(null,{status:403})
 const [m]=await (await db('/rest/v1/member_preview_items?select=attachment,details&kind=eq.chat&id=eq.'+id+'&client_id=eq.'+mid)).json()
 if(!m?.attachment||!['pdf','png','jpg'].includes(m.details?.ext))return new Response(null,{status:404})
 return new Response(Buffer.from(m.attachment,'base64'),{headers:{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="aude.'+m.details.ext+'"','X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'}})
}
