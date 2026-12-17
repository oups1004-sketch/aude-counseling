import {recipient} from './delivery'
import {access} from '../account/desk-data'
import {supabaseAdminRequest as db} from '../lib/supabase'
import {revalidatePath} from 'next/cache'
async function update(id:string,office:boolean,data:FormData){
 'use server'
 if(!await access(id,office))throw Error('로그인을 확인해 주세요.')
 const m=await recipient(id),mode=String(data.get('via'))
 if(!(mode==='email'?m.email:['sms','kakao'].includes(mode)&&m.phone))throw Error('인증된 연락처가 필요합니다.')
 await db('/rest/v1/aude_members?id=eq.'+id,{method:'PATCH',body:JSON.stringify({notify_via:mode})})
 revalidatePath(office?'/admin/clients':'/account')
}
export default async function Preference({id,office}:{id:string;office:boolean}){
 const m=await recipient(id)
 if(!m.phone&&!m.email)return null
 return <details><summary>알림 방식 · {m.mode==='email'?'이메일':m.mode==='sms'?'문자':'카카오 알림톡'}</summary>
 <form action={update.bind(null,id,office)}><select name="via" aria-label="알림 방식" defaultValue={m.mode}>
 {m.phone&&<><option value="kakao">카카오 알림톡{m.ready.sms?" · 실패 시 문자":""}</option><option value="sms">문자</option></>}
 {m.email&&<option value="email">이메일</option>}</select><button>저장</button></form></details>
}
