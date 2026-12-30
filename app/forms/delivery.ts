import {createHmac,randomUUID} from 'node:crypto'
import {supabaseAdminRequest as db} from '../lib/supabase'
import {contactValue} from '../account/contact'
import {relay} from '../lib/office-relay'
import {alerts} from '../lib/alert-ids'
import {documentReturn} from '../account/room-links'
const env=process.env
export async function recipient(id:string,event='DOCUMENT'){
 const [m]=await (await db('/rest/v1/aude_members?select=notify_via,name,phone,email,verified_at,phone_verified_at,preview&withdrawn_at=is.null&id=eq.'+id)).json()
 if(!m)throw Error("알림 수신 대상 없음");
 const email=!m.preview&&m.verified_at&&contactValue('email',m.email)
 const phone=!m.preview&&m.phone_verified_at&&contactValue('kakao',m.phone)
 const document=event==='DOCUMENT'
 const template=document?alerts.consent.id:env['SOLAPI_'+event+'_TEMPLATE_ID']
 const relayReady=!!(env.AUDE_RELAY_SOLAPI_API_KEY?.trim()&&env.AUDE_RELAY_SOLAPI_API_SECRET?.trim()&&/^[a-f0-9]{64}$/.test(env.AUDE_RELAY_TOKEN?.trim()||''))
 const sms=!!(phone&&(document?relayReady:env.AUDE_SMS_ENABLED==='true'&&env.SOLAPI_API_KEY&&env.SOLAPI_API_SECRET&&env.SOLAPI_SENDER))
 const mode:string=m.notify_via||(phone?'kakao':'email')
 return {name:m.name,email,phone,template,event,mode,ready:{sms,email:!!(email&&env.RESEND_API_KEY&&contactValue('email',env.AUDE_EMAIL_FROM)&&env.AUDE_EMAIL_ENABLED==='true'),kakao:!!(phone&&(document?relayReady:env.SOLAPI_API_KEY&&env.SOLAPI_API_SECRET&&env.SOLAPI_PF_ID&&template&&env.AUDE_KAKAO_ENABLED==='true'))}}
}
export async function deliver(m:Awaited<ReturnType<typeof recipient>>,mode:string,message:string,key:string){
 if(m.event==='DOCUMENT'&&mode!=='email')return false // Document links require an authorized packet; use notifyConsent.
 const signal=AbortSignal.timeout(9500)
 if(mode==='email'&&m.ready.email){
 const r=await fetch('https://api.resend.com/emails',{method:'POST',signal,headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({from:'아우데 <'+env.AUDE_EMAIL_FROM+'>',to:[m.email],subject:'[아우데] '+(m.event==='DOCUMENT'?'서류 작성 요청':'새 안내'),text:message+'\n\n내 상담실 열기\nhttps://www.audecounseling.com/account'+(m.event==='DOCUMENT'?'?view=papers':m.event==='PAYMENT'?'?view=payments':m.event==='BOOKING'?'?view=schedule':'')})})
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

export async function notify(id:string,event:'ASSESSMENT'|'BOOKING'|'PAYMENT',key:string,override?:string){
 const m=await recipient(id,event)
 const method=override||m.mode
 const text=event==='PAYMENT'?'내 상담실에서 결제 안내를 확인해 주세요.':event==='ASSESSMENT'?'요청하신 자료가 발송되었습니다. 모두 완료하신 뒤 아우데 카카오톡 채널로 알려 주세요.':'예약이 등록되었습니다. 내 상담실에서 일정과 작성할 서류를 확인해 주세요.'
 return deliver(m,method,text,key)
}

/** Only pending, non-cancelled session documents owned by this member can be sent. */
const packets='/rest/v1/aude_form_packets'
const pending=(id:string)=>packets+'?client_id=eq.'+id+'&signed_at=is.null&cancelled_at=is.null&docs=cs.'+encodeURIComponent('[{"key":"session"}]')
const progress='알림 발송 확인 중 · '
type PendingPacket={id:string;delivery:string|null}
type ConsentResult='accepted'|'unavailable'|'already'|'unknown'
export async function notifyConsent(id:string,ref?:string,mode:'kakao'|'sms'='kakao',retry=false):Promise<ConsentResult>{
 // documentReturn validates UUIDs; refuse invalid inputs before building database filters.
 if(!documentReturn(id,id)||ref&&!documentReturn(ref,id))return 'unavailable'
 const m=await recipient(id)
 if(!m.ready[mode]||!m.phone||!m.name||m.name.length>120||/[\r\n]/.test(m.name))return 'unavailable'
 const path=pending(id)+(ref?'&id=eq.'+ref:'')
 const rows:PendingPacket[]=await (await db(path+'&select=id,delivery&order=created_at.desc&limit=1')).json()
 const p=rows[0]
 if(!p||!documentReturn(p.id,id))return 'unavailable'
 // Automatic paths only send a newly issued / never notified document, not historical retries.
 if(!retry&&p.delivery!==null&&p.delivery!=='내 상담실 등록')return 'already'
 if(p.delivery?.startsWith(progress)&&Date.now()-Date.parse(p.delivery.slice(progress.length))<120000)return 'already'
 const claim=progress+new Date().toISOString()
 const target=pending(id)+'&id=eq.'+p.id
 const oldFilter=p.delivery===null?'&delivery=is.null':'&delivery=eq.'+encodeURIComponent(p.delivery)
 const claimed=await (await db(target+oldFilter,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({delivery:claim})})).json()
 if(!claimed.length)return 'already'
 const url='https://www.audecounseling.com'+documentReturn(p.id,id)
 const text='[아우데] 작성할 서류가 도착했습니다. 로그인 후 확인해 주세요.\n'+url
 const base={to:m.phone,from:'07045071330',customFields:{source:'office'}}
 const message=mode==='kakao'?{...base,type:'ATA',kakaoOptions:{pfId:'KA01PF261222015125790vWiYm6JMt6A',templateId:alerts.consent.id,disableSms:!m.ready.sms,variables:{'#{이름}':m.name,'#{서류ID}':p.id,'#{회원ID}':id}}}:{...base,type:'LMS',text}
 let ok=false
 try{
  const r=await relay('send',{messages:[message]})
  if(r.ok){
   const result=await r.json()
   ok=!!result.groupInfo?.groupId&&!result.errorCode&&!result.failedMessageList?.length&&!result.groupInfo?.count?.registeredFailed
  }
 }catch{/* The provider may have accepted a timed-out request. Never retry automatically. */}
 const delivery=(mode==='kakao'?'알림톡':'문자')+(ok?' 발송 접수':' 발송 미확인 · 발송 내역 확인 필요')
 await db(target+'&delivery=eq.'+encodeURIComponent(claim),{method:'PATCH',body:JSON.stringify({delivery})})
 return ok?'accepted':'unknown'
}
