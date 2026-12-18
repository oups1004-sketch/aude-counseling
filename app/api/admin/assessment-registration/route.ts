import {examPlan,planTitle} from '../../../lib/assessment-hub-model'
import {packageFee,selection} from '../../../prices'
import {slots} from '../../../lib/exam-order'
import {admin,validId} from '../../../lib/tat'
import {supabaseAdminRequest as db} from '../../../lib/supabase'
import {isConfirmedClient} from '../../../lib/client-eligibility'
import {newOperation,getOperations} from '../../../lib/operations'
import {amount,seoulDate,chargeTotals} from '../../../lib/operations-model'
import {notify} from '../../../forms/delivery'
async function eligible(id:string){
 const rows=await getOperations(id)
 const paid=new Set(rows.filter(({data:d})=>d.type==='aude-charge'&&!d.archived&&Number(d.amount)>0&&chargeTotals(d).net>=Number(d.amount)).map(r=>r.id))
 const linked=new Set(rows.filter(({data:d})=>d.type==='aude-appointment'&&d.kind==='개인상담'&&!d.archived&&['예약','완료'].includes(d.status||'')&&paid.has(d.chargeId||'')).map(r=>r.data.chargeId))
 return linked.size>=3
}
async function pendingExam(id:string){
 const [rows,clients]=await Promise.all([
  db('/rest/v1/aude_request_queue?select=id&linked_case=eq.'+id+'&state=in.('+encodeURIComponent('등록,접수,확정')+')&body=not.like.'+encodeURIComponent('개인상담*')+'&order=sent_at.desc,id.desc&limit=50').then(r=>r.json()),
  db('/rest/v1/counseling_requests?select=assessments:data->assessments&id=eq.'+id).then(r=>r.json())
 ])
 const used=new Set(slots(clients[0]?.assessments).map(x=>x.sourceRequest))
 const request=rows.find((x:{id:string})=>!used.has(x.id))
 if(!request)return null
 const [r]=await (await db('/rest/v1/member_preview_items?select=selected:details->selected,answers:details->receipt->answers&id=eq.'+request.id+'&kind=eq.request')).json()
 const info=r?.selected
 if(!info)return null
 const plan=selection(info.plan==='single'?'단일 심리검사':info.plan==='basic'?'심리검사 패키지':'맞춤형 검사',info.plan==='single'?info.names[0]:'')
 if(!plan||plan.label!==info.label)return null
 return {...plan,id:request.id,reason:r.answers?.['assessment:reason']?.[0],goal:r.answers?.['assessment:goal']?.[0]}
}
export async function GET(req:Request){
 if(!await admin())return new Response(null,{status:403})
 const id=new URL(req.url).searchParams.get('clientId')||''
 if(!validId(id))return new Response(null,{status:400})
 if(new URL(req.url).searchParams.has('application'))return Response.json({application:await pendingExam(id)},{headers:{'Cache-Control':'private, no-store'}})
 return Response.json({eligible:await eligible(id)},{headers:{'Cache-Control':'private, no-store'}})
}
export async function POST(req:Request){
 if(!await admin()||req.headers.get('sec-fetch-site')==='cross-site')return new Response(null,{status:403})
 try{
 const i=await req.json(),id=i.clientId,key=i.requestId
 const names:string[]=(Array.isArray(i.tests)?i.tests:[i.testName]).map((n:unknown)=>typeof n==='string'?n.trim():'')
 if(!names.length||names.length>24||names.some(n=>!n||n.length>100)||new Set(names.map(n=>n.toLowerCase())).size!==names.length)throw Error('검사명과 중복 선택을 확인해 주세요.')
 const testName=names[0]
 if(!validId(id)||!validId(key)||!testName||testName.length>100||!['심리검사 신청','개인상담 중 심리검사'].includes(i.usage)||!['일반','3회기 무료','직접 입력'].includes(i.fee))throw Error('검사 정보를 확인해 주세요.')
 const price=amount(i.amount)
 const tailored=i.tailored===true
 if(tailored&&(price!==packageFee||i.usage!=='심리검사 신청'))throw Error('개인 맞춤형 검사는 140,000원입니다.')
 if(i.fee==='3회기 무료'&&(price!==0||i.usage!=='개인상담 중 심리검사'))throw Error('개인상담 중 심리검사만 무료 적용할 수 있습니다.')
 const [row]=await (await db('/rest/v1/counseling_requests?select=id,data&id=eq.'+id)).json()
 if(!isConfirmedClient(row?.data))throw Error('내담자를 확인해 주세요.')
 const d=row.data, existing=slots(d.assessments).find(x=>x.orderId===key||x.id===key)
 if(existing)return Response.json({existing:true,notice:'이미 등록된 검사입니다. 실시 일정은 캘린더에서 확인해 주세요.'})
 if(i.sourceRequest){
  const source=await pendingExam(id)
  if(!source||source.id!==i.sourceRequest||tailored!==(source.plan==='custom')||price!==source.amount||(!tailored&&source.names.join('|')!==names.join('|')))throw Error('신청 내용이 달라졌습니다. 다시 확인해 주세요.')
 }
 if(slots(d.assessments).length+names.length>200)throw Error('검사 기록 한도를 확인해 주세요.')
 if(i.fee==='3회기 무료'&&!await eligible(id))throw Error('개인상담 3회기 결제 내역을 확인해 주세요.')
 const plan=examPlan(names,tailored)
 const record={plan,sourceRequest:i.sourceRequest||undefined,tailored,id:key,orderId:key,orderItems:names.length>1?names.slice(1).map(testName=>({id:crypto.randomUUID(),testName})):undefined,testName,date:'',status:'발송 전',scores:'',note:'',reaction:'',interpretationDate:'',updatedAt:new Date().toISOString(),usage:i.usage,fee:i.fee,price,chargeId:price?key:null}
 const charge=price?newOperation('aude-charge',{clientId:id,clientName:d.clientName||d.name||'내담자',title:((plan?planTitle[plan]+' · ':'심리검사 · ')+names.join(' · ')).slice(0,120),memo:i.usage,date:seoulDate(),amount:price},key):null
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
