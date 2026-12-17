import {admin,validId} from '../../../lib/tat'
import {supabaseAdminRequest as db} from '../../../lib/supabase'
import {isConfirmedClient} from '../../../lib/client-eligibility'
import {newOperation} from '../../../lib/operations'
import {amount,seoulDate} from '../../../lib/operations-model'
import {notify} from '../../../forms/delivery'
export async function POST(req:Request){
 if(!await admin()||req.headers.get('sec-fetch-site')==='cross-site')return new Response(null,{status:403})
 try{
 const i=await req.json(),id=i.clientId,key=i.requestId,testName=String(i.testName||'').trim()
 if(!validId(id)||!validId(key)||!testName||testName.length>100||!['심리검사 신청','개인상담 중 심리검사'].includes(i.usage)||!['일반','3회기 무료','직접 입력'].includes(i.fee))throw Error('검사 정보를 확인해 주세요.')
 const price=amount(i.amount)
 if(i.fee==='3회기 무료'&&(price!==0||i.usage!=='개인상담 중 심리검사'))throw Error('개인상담 중 심리검사만 무료 적용할 수 있습니다.')
 const [row]=await (await db('/rest/v1/counseling_requests?select=id,data&id=eq.'+id)).json()
 if(!isConfirmedClient(row?.data))throw Error('내담자를 확인해 주세요.')
 const d=row.data, existing=(d.assessments||[]).find((x:{id:string})=>x.id===key)
 if(existing)return Response.json({notice:'이미 등록된 검사입니다.'})
 if((d.assessments||[]).length>=200)throw Error('검사 기록 한도를 확인해 주세요.')
 if(i.fee==='3회기 무료'){
   const ops=await (await db('/rest/v1/counseling_requests?select=data&data->>type=eq.aude-appointment&data->>clientId=eq.'+id+'&data->>status=eq.'+encodeURIComponent('완료')+'&data->>kind=eq.'+encodeURIComponent('개인상담'))).json()
   if(Math.max((d.sessions||[]).length,ops.length)<3)throw Error('완료한 개인상담이 3회기 이상일 때 무료 적용할 수 있습니다.')
 }
 const record={id:key,testName,date:'',status:'발송 전',scores:'',note:'',reaction:'',interpretationDate:'',updatedAt:new Date().toISOString(),usage:i.usage,fee:i.fee,price,chargeId:price?key:null}
 const charge=price?newOperation('aude-charge',{clientId:id,clientName:d.clientName||d.name||'내담자',title:'심리검사 · '+testName,memo:i.usage,date:seoulDate(),amount:price},key):null
 await db('/rest/v1/rpc/aude_register_assessment',{method:'POST',body:JSON.stringify({case_id:id,snapshot:d,record,charge})})
 let notice=price?'검사 등록 · 미수납 생성':'무료 검사 등록'
 if(price){
  try{const [m]=await (await db('/rest/v1/aude_members?select=id&withdrawn_at=is.null&linked_case=eq.'+id)).json()
   if(m){const sent=await notify(m.id,'PAYMENT',key,'kakao');notice+=sent?' · 결제 안내 알림 접수':' · 알림톡 미발송'}
   else notice+=' · 연결 회원 없음'
  }catch{notice+=' · 알림톡 미확인'}
 }
 return Response.json({notice})
 }catch(e){return Response.json({error:e instanceof Error&&!e.message.startsWith('Supabase')?e.message:'등록에 실패했습니다. 다시 확인해 주세요.'},{status:400})}
}
