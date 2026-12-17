import {createHmac,randomUUID} from 'node:crypto'
import {supabaseAdminRequest as db} from '../lib/supabase'
import {contactValue} from '../account/contact'
const env=process.env
export async function recipient(id:string){
 const [m]=await (await db('/rest/v1/aude_members?select=name,phone,email,verified_at,phone_verified_at,preview&id=eq.'+id)).json()
 const email=!m.preview&&m.verified_at&&contactValue('email',m.email)
 const phone=!m.preview&&m.phone_verified_at&&contactValue('kakao',m.phone)
 return {name:m.name,email,phone,ready:{email:!!(email&&env.RESEND_API_KEY&&contactValue('email',env.AUDE_EMAIL_FROM)&&env.AUDE_EMAIL_ENABLED==='true'),kakao:!!(phone&&env.SOLAPI_API_KEY&&env.SOLAPI_API_SECRET&&env.SOLAPI_PF_ID&&env.SOLAPI_DOCUMENT_TEMPLATE_ID&&env.AUDE_KAKAO_ENABLED==='true')}}
}
export async function deliver(m:Awaited<ReturnType<typeof recipient>>,mode:string,message:string,key:string){
 const signal=AbortSignal.timeout(9500)
 if(mode==='email'&&m.ready.email){
 const r=await fetch('https://api.resend.com/emails',{method:'POST',signal,headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({from:'아우데 <'+env.AUDE_EMAIL_FROM+'>',to:[m.email],subject:'[아우데] 서류 작성 요청',text:message+'\n\n내 상담실 열기\nhttps://www.audecounseling.com/account#papers'})})
 return r.ok&&!!(await r.json()).id
 }
 if(mode==='kakao'&&m.ready.kakao){
 const date=new Date().toISOString(),salt=randomUUID(),signature=createHmac('sha256',env.SOLAPI_API_SECRET!).update(date+salt).digest('hex')
 const r=await fetch('https://api.solapi.com/messages/v4/send-many/detail',{method:'POST',signal,headers:{'Content-Type':'application/json',Authorization:'HMAC-SHA256 apiKey='+env.SOLAPI_API_KEY+', date='+date+', salt='+salt+', signature='+signature},body:JSON.stringify({messages:[{to:m.phone,type:'ATA',kakaoOptions:{pfId:env.SOLAPI_PF_ID,templateId:env.SOLAPI_DOCUMENT_TEMPLATE_ID,disableSms:true,variables:{}}}]})})
 const result=await r.json()
 return r.ok&&!!result.groupInfo?.groupId&&!result.failedMessageList?.length&&!result.groupInfo?.count?.registeredFailed
 }
 return false
}
