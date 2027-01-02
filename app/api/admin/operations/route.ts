import {createMeetLink} from '../../../lib/google-meet'
import {supabaseAdminRequest} from '../../../lib/supabase'
import {previewVisits} from '../../../lib/preview-visits'
import { saveAppointment } from '../../../lib/appointment-save';
import { NextResponse } from 'next/server';
import { admin,error,privateHeaders,validId } from '../../../lib/tat';
import { getOperation,getOperations,validateOperation,insertOperation,updateOperation,addPayment } from '../../../lib/operations';
import { OperationType,paymentMethods,validDate,seoulLocal,correctableReceipt,chargeTotals,balances,corrections,seoulDate } from '../../../lib/operations-model';
import {assessmentSources,stockMovements} from '../../../lib/assessment-hub'
import {stockSummary} from '../../../lib/assessment-hub-model'
export const runtime='nodejs';
export async function GET(request:Request){if(!await admin())return NextResponse.json({error:'관리자 로그인이 필요합니다.'},{status:401});try{const rows=await getOperations();if(new URL(request.url).searchParams.get('previewCalendar')==='1'){
 const [visits,tickets]=await Promise.all([previewVisits(),supabaseAdminRequest('/rest/v1/aude_cancel_inbox?select=target_id,reason,requested_at&target_type=eq.appointment&resolved_at=is.null').then(r=>r.json())])
 rows.push(...visits)
 for(const ticket of tickets){
  const row=rows.find(r=>r.id===ticket.target_id&&r.data.status==='예약')
  if(row)Object.assign(row,{cancelRequest:{at:ticket.requested_at,reason:ticket.reason}})
 }
}return NextResponse.json({appointments:rows.filter(r=>r.data.type==='aude-appointment'),charges:rows.filter(r=>r.data.type==='aude-charge'),expenses:rows.filter(r=>r.data.type==='aude-expense')},{headers:privateHeaders});}catch(e){return NextResponse.json({error:error(e)},{status:400});}}
export async function POST(request:Request){if(!await admin())return NextResponse.json({error:'관리자 로그인이 필요합니다.'},{status:401});try{const i=await request.json();if(!validId(i.requestId))throw new Error('저장 요청을 확인해 주세요.');const type=i.type as OperationType;if(type==='aude-appointment')i.status='예약';const fields=await validateOperation(type,i);return NextResponse.json(type==='aude-appointment'?await saveAppointment(fields,i.requestId,undefined,i.prepayment,false,undefined,i.autoMeet!==false):await insertOperation(type,fields,i.requestId),{headers:privateHeaders});}catch(e){return NextResponse.json({error:error(e)},{status:400});}}
export async function PATCH(request:Request){if(!await admin())return NextResponse.json({error:'관리자 로그인이 필요합니다.'},{status:401});try{const i=await request.json(),row=await getOperation(i.id);if(i.action==='refund-set'&&validId(i.batchId)&&row.data.payments?.some(p=>p.batchId===i.batchId))return NextResponse.json(row,{headers:privateHeaders});
 if(i.action==='payment'&&row.data.payments?.some(p=>p.id===i.paymentId))return NextResponse.json(row,{headers:privateHeaders});if(i.version!==row.data.version)throw new Error('다른 변경사항이 저장되었습니다. 기록을 다시 열고 시도해 주세요.');let data=row.data;
 if(data.payapp&&['payment','refund-set','cancel-receipt','evidence','edit'].includes(i.action))throw Error('페이앱 결제는 결제 승인 내역을 통해 처리해 주세요.');
 if(i.action==='void-appointment-receipt'){
  if(data.type!=='aude-appointment'||!data.chargeId||i.confirmed!==true)throw Error('일정을 확인해 주세요.')
  const charge=await getOperation(data.chargeId)
  const receipt=correctableReceipt(charge.data)
  if(!receipt||!receipt.id||receipt.id!==i.paymentId||charge.data.version!==i.chargeVersion||charge.data.clientId!==data.clientId)
   throw Error('수납 내역이 바뀌었어요. 일정을 다시 열어 주세요.')
  const intents=await supabaseAdminRequest('/rest/v1/aude_payapp_intents?select=id&limit=1&charge_id=eq.'+charge.id)
  if((await intents.json()).length)throw Error('페이앱 내역을 먼저 확인해 주세요.')
  if(i.switchMode){
   if(data.status!=='예약'||charge.data.archived||charge.data.refundRequest||!paymentMethods.slice(0,2).some(m=>m===receipt.method)
    ||(charge.data.amount||0)<1000||!['error','returned'].includes(i.switchMode))throw Error('전환 가능한 예약과 계좌이체 내역을 확인해 주세요.')
   const members=await supabaseAdminRequest('/rest/v1/aude_members?select=id&linked_case=eq.'+data.clientId+'&preview=eq.false&withdrawn_at=is.null&phone_verified_at=not.is.null&limit=1')
   if(!(await members.json()).length)throw Error('휴대전화 인증 회원과 연결한 뒤 전환해 주세요.')
   const returned=i.switchMode==='returned'
   if(returned&&(!validDate(i.date)||typeof i.time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(i.time)
    ||i.date+'T'+i.time<receipt.date+'T'+(receipt.time||'00:00')||i.date+'T'+i.time>seoulLocal(new Date().toISOString())))throw Error('반환 일시를 확인해 주세요.')
   const payments=charge.data.payments!.map(p=>p!==receipt?p:returned?{...p,switched:true}:{...p,voided:true,voidedAt:new Date().toISOString(),voidReason:'계좌이체 오입력 · 페이앱 전환'})
   if(returned)payments.push({id:crypto.randomUUID(),direction:'refund',receiptId:receipt.id,method:receipt.method,account:receipt.account,amount:receipt.amount,date:i.date,time:i.time,evidence:'해당 없음',memo:'',refundReason:'페이앱 전환 · 이체 전액 반환',switched:true})
   const linkedCharge=await updateOperation(charge,{...charge.data,payments})
   return NextResponse.json({...row,linkedCharge,notice:'미수납으로 변경했어요. 페이앱 결제 요청을 눌러 발송해 주세요.'},{headers:privateHeaders})
  }
  const linkedCharge=await updateOperation(charge,{...charge.data,payments:charge.data.payments!.map(p=>p===receipt?
    {...p,voided:true,voidedAt:new Date().toISOString(),voidReason:'수납 완료 오입력'}:p)})
  return NextResponse.json({...row,linkedCharge,notice:'수납을 되돌렸어요.'},{headers:privateHeaders})
 }
 if(i.action==='meet-link'){
  if(data.type!=='aude-appointment'||data.archived||data.status!=='예약'||Date.parse(data.startAt!)+(data.duration||60)*60000<=Date.now())throw Error('예정된 일정만 회의 링크를 만들 수 있어요.')
  if(data.meet)return NextResponse.json(row,{headers:privateHeaders})
  const meet=await createMeetLink()
  if(!meet)throw Error('Google Meet 계정을 먼저 연결해 주세요.')
  return NextResponse.json(await updateOperation(row,{...data,meet,meetPlanned:true}),{headers:privateHeaders})
 }
 if(i.action==='appointment-status'){
  if(data.type!=='aude-appointment'||!['완료','취소','불참'].includes(i.status)||data.status!=='예약')throw Error('예약 상태의 일정만 처리할 수 있습니다.');
  const linked=data.chargeId?await getOperation(data.chargeId):undefined;
  if(linked&&(linked.data.type!=='aude-charge'||linked.data.clientId!==data.clientId||linked.data.version!==i.chargeVersion))throw Error('수납 내역이 변경되었습니다. 다시 확인해 주세요.');
  const fields=await validateOperation(data.type,{...data,amount:linked?.data.amount??data.amount??0,startAt:new Date(Date.parse(data.startAt!)+32400000).toISOString().slice(0,16),status:i.status},data);
  if(i.refund){
   if(i.status==='완료'||i.refund.confirmed!==true||!data.chargeId)throw Error('실제 환불을 먼저 확인해 주세요.');
   const charge=linked!;
   if(charge.data.type!=='aude-charge'||charge.data.clientId!==data.clientId)throw Error('수납 정보 확인이 필요합니다.');
   if(typeof i.refund.date!=='string'||i.refund.date>seoulDate())throw Error('환불일은 오늘까지 선택할 수 있습니다.');
  }
  return NextResponse.json(await saveAppointment(fields,row.id,row,undefined,i.retainPayment===true,linked?{version:linked.data.version,refund:i.refund?{...i.refund,direction:'refund',evidence:'해당 없음'}:undefined}:undefined),{headers:privateHeaders});
 }
 if(i.action==='payment')data=addPayment(data,i);
 else if(i.action==='refund-set'){
  if(!validId(i.batchId)||!i.confirmed||i.confirmed!==true||!Array.isArray(i.items)||!i.items.length||i.items.length>300||i.clientId!==(data.clientId||'')||i.date>seoulDate())throw Error('환불 정보를 확인해 주세요.')
  const seen=new Set<string>()
  for(const item of i.items){
   const source=balances(data).find(r=>r.p.id===item.receiptId)
   if(!source||seen.has(item.receiptId)||data.payments?.some(p=>p.id===item.paymentId)||!Number.isSafeInteger(item.amount)||item.amount<=0||item.amount>source.left||i.date<source.p.date)throw Error('입금일과 환불 가능 잔액을 다시 확인해 주세요.')
   seen.add(item.receiptId)
   const result=addPayment(data,{...i,...item,date:i.date,direction:'refund',method:i.method||source.p.method,evidence:'해당 없음'})
   data={...result,payments:result.payments!.map(p=>p.id===item.paymentId?{...p,batchId:i.batchId,receiptId:source.p.id}:p)}
  }
 }
 else if(i.action==='cancel-receipt'){
  const reason=typeof i.reason==='string'?i.reason.trim():''
  const note=typeof i.note==='string'?i.note.trim():''
  if(data.type!=='aude-charge'||data.archived||!corrections.includes(reason)||reason==='기타'&&!note||note.length>500)throw Error('취소 사유를 확인해 주세요.')
  const source=balances(data).find(r=>r.p.id===i.paymentId)
  if(!source||source.left!==source.p.amount)throw Error('이미 취소되었거나 환불 이력이 있는 입금입니다.')
  data={...data,payments:data.payments!.map(p=>p.id===i.paymentId?{...p,voided:true,voidedAt:new Date().toISOString(),voidReason:[reason,note].filter(Boolean).join(' · ')}:p)}
 }
 else if(i.action==='charge-memo'){
  if(data.type!=='aude-charge'||typeof i.memo!=='string'||i.memo.length>1000)throw Error('메모를 확인해 주세요.')
  data={...data,memo:i.memo.trim(),memoHistory:[...(data.memoHistory||[]),{at:new Date().toISOString(),memo:data.memo}]}
 }
 else if(i.action==='evidence'){if(data.type!=='aude-charge'||!['확인 필요','처리 완료','해당 없음'].includes(i.evidence)||!data.payments?.some(p=>p.id===i.paymentId))throw new Error('증빙 상태를 확인해 주세요.');data={...data,payments:data.payments!.map(p=>p.id===i.paymentId?{...p,evidence:i.evidence}:p)};}
 else if(i.action==='archive'){
 if(i.archived&&!data.archived&&data.stockPurchase){
 const all=await assessmentSources()
 const stock=stockSummary(await stockMovements(await getOperations()),all.entries,all.usage)
 const m=data.stockPurchase
 if((stock.find(s=>s.id===m.itemId)?.remaining??0)<m.quantity)throw Error('이미 사용한 검사지가 있어 구매를 취소할 수 없습니다.')
 }
 if(data.type==='aude-appointment')throw new Error('일정 상태를 취소로 변경해 주세요.');if(typeof i.archived!=='boolean')throw new Error('취소 상태를 확인해 주세요.');if(i.archived&&data.type==='aude-charge'&&chargeTotals(data).net>0)throw new Error('보유 중인 수납금이 있습니다. 실제 환불은 환불 기록으로, 오입력은 수납 취소로 처리한 뒤 항목을 취소해 주세요.');if(!i.archived&&data.archiveSource==='appointment')throw new Error('일정에서 취소 상태를 변경해 주세요. 환불한 일정은 새로 등록해 주세요.');data={...data,archived:i.archived,archiveSource:i.archived?'manual':undefined};}
 else if(i.action==='edit'){if(data.type==='aude-charge'&&(await getOperations()).some(r=>r.data.type==='aude-appointment'&&r.data.chargeId===row.id))throw new Error('일정에 연결된 수납 정보는 해당 일정에서 수정해 주세요.');if(data.type==='aude-appointment')i.status=data.status;const fields=await validateOperation(data.type,i,data);if(data.type==='aude-appointment')return NextResponse.json(await saveAppointment(fields,row.id,row,undefined,['취소','불참'].includes(data.status||''),undefined,typeof i.autoMeet==='boolean'?i.autoMeet:undefined),{headers:privateHeaders});data={...data,...fields};}
 else throw new Error('요청을 확인해 주세요.');return NextResponse.json(await updateOperation(row,data),{headers:privateHeaders});}catch(e){return NextResponse.json({error:error(e)},{status:400});}}



export async function DELETE(request:Request){
 if(!await admin()||request.headers.get('sec-fetch-site')==='cross-site')return new Response(null,{status:403})
 try{
 const {id,version,stock}=await request.json()
 const db=(await import('../../../lib/supabase')).supabaseAdminRequest
 const base='/rest/v1/counseling_requests?'
 let filter=''
 if(stock){
  if(!validId(stock))throw Error('재고를 확인해 주세요.')
  const all=await assessmentSources(),ops=await getOperations()
  const item=stockSummary(await stockMovements(ops),all.entries,all.usage).find(s=>s.id===stock)
  if(!item||item.used)throw Error('검사지 사용 기록이 있어 삭제할 수 없습니다.')
  if(ops.some(r=>!r.data.archived&&r.data.stockPurchase?.itemId===stock))throw Error('수납·지출에서 연결된 구매를 먼저 취소하거나 삭제해 주세요.')
  filter='data->>type=eq.aude-test-stock&data->movement->>itemId=eq.'+stock
 }else{
  const row=await getOperation(id),d=row.data
  if(d.payapp)throw Error('페이앱 거래 이력은 삭제할 수 없습니다.');
  if(d.type==='aude-appointment'){
   if(d.version!==version)throw Error('변경된 일정입니다. 다시 열어 주세요.')
   const charge=d.chargeId?await getOperation(d.chargeId):null
   const result:string=await (await db('/rest/v1/rpc/aude_hide_appointment',{method:'POST',body:JSON.stringify({
    p_id:id,p_version:version,p_charge_version:charge?.data.version??null
   })})).json()
   const reasons:Record<string,string>={
    session:'이 회기에 상담 기록이 있어 삭제할 수 없어요.',
    linked:'검사나 문서 등 연결된 기록이 있어 삭제할 수 없어요.',
    history:'수납 또는 결제 이력이 있어 삭제할 수 없어요.',
    request:'내담자의 취소 요청을 먼저 처리해 주세요.'
   }
   if(result!=='ok')throw Error(reasons[result]||'연결된 내역이 변경됐어요. 일정을 다시 열어 주세요.')
   return Response.json({ok:true})
  }
  if(d.version!==version)throw Error('내역을 다시 확인해 주세요.')
  if(d.attachments?.length)throw Error('영수증이 첨부된 내역은 취소로 처리해 주세요.')
  const ops=await getOperations()
  if(d.type==='aude-charge'){
   if(ops.some(r=>r.data.chargeId===id))throw Error('일정에 연결된 청구입니다. 일정 상세에서 취소해 주세요.')
   if((await assessmentSources(d.clientId)).entries.some(e=>e.chargeId===id))throw Error('검사와 연결된 청구입니다. 청구 취소 후 검사 기록을 먼저 정리해 주세요.')
  }
  if(d.stockPurchase&&!d.archived){
   const all=await assessmentSources(),m=d.stockPurchase
   if((stockSummary(await stockMovements(ops),all.entries,all.usage).find(s=>s.id===m.itemId)?.remaining??0)<m.quantity)throw Error('이미 사용한 검사지가 있습니다.')
  }
  filter='id=eq.'+id+'&data->>version=eq.'+version
 }
 const rows=await (await db(base+filter+'&select=id',{method:'DELETE',headers:{Prefer:'return=representation'}})).json()
 if(!rows.length)throw Error('삭제할 기록이 없습니다.')
 return Response.json({ok:true})
 }catch(e){return Response.json({error:error(e)},{status:400})}
}
