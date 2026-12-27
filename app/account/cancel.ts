'use server'
import {currentMember} from './actions'
import {redirect} from 'next/navigation'
import {validId} from '../lib/tat'
import {supabaseAdminRequest as db} from '../lib/supabase'

export async function cancel(id:string,form:FormData){
 const m=await currentMember()
 if(!m||!validId(id))redirect('/account')
 const back='/account?view=requests'
 const choice=String(form.get('reason')||'')
 const reason=choice==='기타'?String(form.get('other')||'').trim().slice(0,300):choice.slice(0,60)
 let ok=false
 try{
  ok=await (await db('/rest/v1/rpc/aude_cancel_application',{method:'POST',body:JSON.stringify({member_key:m.id,request_key:id,reason})})).json()===true
 }catch{}
 redirect(back+(ok?'&saved=cancelled':'&error=cancel'))
}
