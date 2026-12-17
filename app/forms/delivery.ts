import {createHmac,randomUUID} from 'node:crypto'
import {supabaseAdminRequest as db} from '../lib/supabase'
import {contactValue} from '../account/contact'
const env=process.env
export async function recipient(id:string,event='DOCUMENT'){
 const [m]=await (await db('/rest/v1/aude_members?select=notify_via,name,phone,email,verified_at,phone_verified_at,preview&withdrawn_at=is.null&id=eq.'+id)).json()
 if(!m)throw Error("알림 수신 대상 없음");
 const email=!m.preview&&m.verified_at&&contactValue('email',m.email)
 const phone=!m.preview&&m.phone_verified_at&&contactValue('kakao',m.phone)
 const template=env['SOLAPI_'+event+'_TEMPLATE_ID']
 const sms=!!(phone&&env.AUDE_SMS_ENABLED==='true'&&env.SOLAPI_API_KEY&&env.SOLAPI_API_SECRET&&env.SOLAPI_SENDER)
 const mode:string=m.notify_via||(phone?'kakao':'email')
 return {name:m.name,email,phone,template,event,mode,ready:{sms,email:!!(email&&env.RESEND_API_KEY&&contactValue('email',env.AUDE_EMAIL_FROM)&&env.AUDE_EMAIL_ENABLED==='true'),kakao:!!(phone&&env.SOLAPI_API_KEY&&env.SOLAPI_API_SECRET&&env.SOLAPI_PF_ID&&template&&env.AUDE_KAKAO_ENABLED==='true')}}
}
export async function deliver(m:Awaited<ReturnType<typeof recipient>>,mode:string,message:string,key:string){
 const signal=AbortSignal.timeout(9500)
 if(mode==='email'&&m.ready.email){
 const r=await fetch('https://api.resend.com/emails',{method:'POST',signal,headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({from:'아우데 <'+env.AUDE_EMAIL_FROM+'>',to:[m.email],subject:'[아우데] '+(m.event==='DOCUMENT'?'서류 작성 요청':'새 안내'),text:message+'\n\n내 상담실 열기\nhttps://www.audecounseling.com/account'+(m.event==='DOCUMENT'?'#papers':'#conversation')})})
 return r.ok&&!!(await r.json()).id
 }
 if(mode==='kakao'&&m.ready.kakao||mode==='sms'&&m.ready.sms){
 const sender=env.SOLAPI_SENDER?.replace(/-/g,'')
 const sms={from:sender,text:'[아우데] 새 안내 https://audecounseling.com/account'}
 const date=new Date().toISOString(),salt=randomUUID(),signature=createHmac('sha256',env.SOLAPI_API_SECRET!).update(date+salt).digest('hex')
 const r=await fetch('https://api.solapi.com/messages/v4/send-many/detail',{method:'POST',signal,headers:{'Content-Type':'application/json',Authorization:'HMAC-SHA256 apiKey='+env.SOLAPI_API_KEY+', date='+date+', salt='+salt+', signature='+signature},body:JSON.stringify({messages:[{to:m.phone,...(mode==='sms'?{...sms,type:'SMS'}:{...(m.ready.sms?sms:{}),type:'ATA',kakaoOptions:{pfId:env.SOLAPI_PF_ID,templateId:m.template,disableSms:!m.ready.sms,variables:{}}})}]})})
 const result=await r.json()
 return r.ok&&!!result.groupInfo?.groupId&&!result.failedMessageList?.length&&!result.groupInfo?.count?.registeredFailed
 }
 return false
}

export async function notify(id:string,event:'ASSESSMENT'|'BOOKING'|'MESSAGE'|'PAYMENT',key:string,override?:string){
 const m=await recipient(id,event)
 const method=override||m.mode
 const text=event==='PAYMENT'?'내 상담실에서 결제 안내를 확인해 주세요.':event==='ASSESSMENT'?'요청하신 자료가 발송되었습니다. 모두 완료하신 뒤 내 상담실 1:1 대화로 알려 주세요.':event==='BOOKING'?'예약이 등록되었습니다. 내 상담실에서 일정과 작성할 서류를 확인해 주세요.':'새로운 메시지가 도착했습니다.'
 return deliver(m,method,text,key)
}

export async function notifyOffice(id:string,key:string){
 const to=contactValue('email',env.AUDE_OFFICE_ALERT_EMAIL)
 if(!to||!env.RESEND_API_KEY||env.AUDE_EMAIL_ENABLED!=='true'||!contactValue('email',env.AUDE_EMAIL_FROM))return
 const [m]=await (await db('/rest/v1/aude_members?select=preview&withdrawn_at=is.null&id=eq.'+id)).json()
 if(!m||m.preview)return
 await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(5000),headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({from:env.AUDE_EMAIL_FROM,to:[to],subject:'아우데 · 새 메시지',text:'새 메시지를 확인해 주세요. https://www.audecounseling.com/admin/messages'})})
}
