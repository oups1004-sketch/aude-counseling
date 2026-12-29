'use server'
import {currentMember} from './actions'
import {redirect} from 'next/navigation'
import {validId} from '../lib/tat'
import {supabaseAdminRequest as db} from '../lib/supabase'

export async function cancel(id:string,form:FormData){
 const m=await currentMember()
 if(!m||!validId(id))redirect('/account')
 const back='/account?view=requests'
 const reason=String(form.get('other')||form.get('reason')||'').trim().slice(0,300)
 let ok=false
 try{
  ok=await (await db('/rest/v1/rpc/aude_cancel_application',{method:'POST',body:JSON.stringify({member_key:m.id,request_key:id,reason})})).json()===true
 }catch{}
 redirect(back+(ok?'&saved=cancelled':'&error=cancel'))
}


export async function requestCancel(type:'appointment'|'application',target:string,form:FormData){
 const member=await currentMember()
 if(!member||!validId(target)||!['appointment','application'].includes(type))redirect('/account')
 let ok=false
 try{
  if(type==='appointment'){
   const {getOperation}=await import('../lib/operations')
   const {data}=await getOperation(target)
   if(!member.linked_case||data.clientId!==member.linked_case||data.type!=='aude-appointment'||data.status!=='예약'||data.archived||!data.startAt||Date.parse(data.startAt)<=Date.now())throw Error()
  }else{
   const [row]=await (await db('/rest/v1/aude_active_intake?select=state&id=eq.'+target+'&client_id=eq.'+member.id)).json()
   if(!row||!['등록','접수','확정'].includes(row.state))throw Error()
  }
  await db('/rest/v1/aude_cancel_inbox',{method:'POST',body:JSON.stringify({reason:String(form?.get('reason')||'').trim().slice(0,300),target_type:type,target_id:target,member_id:member.id})})
  ok=true
 }catch{}
 redirect(ok?'/account?saved=cancelPending':'/account?error=cancel')
}
