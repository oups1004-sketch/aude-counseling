'use server'
import {currentMember} from './actions'
import {redirect} from 'next/navigation'
import {validId} from '../lib/tat'
import {trustedOperation} from '../lib/operations'
import {supabaseAdminRequest as db} from '../lib/supabase'
import {stamp} from './session-history'

export async function cancel(id:string,booking:boolean,form:FormData){
 const m=await currentMember()
 if(!m||!validId(id))redirect('/account')
 const back='/account?view=requests'
 const choice=String(form.get('reason')||'')
 const reason=choice==='기타'?String(form.get('other')||'').trim().slice(0,300):choice.slice(0,60)
 let ok=false
 try{
  let rpc='aude_cancel_application'
  let params:object={member_key:m.id,request_key:id,reason}
  if(booking){
   if(!m.linked_case)throw Error()
   const [row]=await (await db('/rest/v1/counseling_requests?select=id,data,created_at&id=eq.'+id+'&data->>clientId=eq.'+m.linked_case)).json()
   if(!trustedOperation(row)||row.data.type!=='aude-appointment'||row.data.startAt!==form.get('start'))throw Error()
   rpc='aude_booking_message'
   params={member_key:m.id,booking_key:id,expected_version:row.data.version,message:'[예약 취소 요청] '+stamp(row.data.startAt)+' · '+(row.data.kind||'상담')+'\n결제한 금액이 있다면 환불도 함께 요청합니다.'+(reason?'\n사유 · '+reason:'')}
  }
  ok=await (await db('/rest/v1/rpc/'+rpc,{method:'POST',body:JSON.stringify(params)})).json()===true
 }catch{}
 redirect(back+(ok?booking?'&saved=asked':'&saved=cancelled':'&error=cancel'))
}
