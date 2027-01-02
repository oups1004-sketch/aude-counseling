import {createMeetLink} from './google-meet'
import {notify,notifyConsent} from '../forms/delivery'
import {defaults} from '../forms/model'
import { createHash } from 'node:crypto';
import { supabaseAdminRequest } from './supabase';
import { addPayment, getOperation, newOperation, trustedOperation, updateOperation } from './operations';
import { Operation, OperationRow, chargeTotals, payappPending, seoulDate, seoulLocal, paymentMethods, validDate } from './operations-model';

// Stable across retries without collapsing UUIDs that differ only in their last digit.
function chargeIdFor(id: string) {
  const hash = createHash('sha256').update('aude-appointment-charge:' + id).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

export async function saveAppointment(fields: Partial<Operation>, requestId: string, old?: OperationRow, prepayment?: { time: string; depositor:string; date: string }, retainPayment=false, settlement?:{version:number;refund?:Record<string,unknown>}, autoMeet?:boolean) {
  if(autoMeet!==undefined)fields.meetPlanned=!!fields.meet||autoMeet;
  else if(fields.meet)fields.meetPlanned=true;
  const charge = old?.data.chargeId ? await getOperation(old.data.chargeId) : undefined;
  if (charge && (charge.data.type !== 'aude-charge' || charge.data.clientId !== fields.clientId)) {
    throw new Error('연결된 수납 항목을 확인해 주세요.');
  }
  if(charge?.data.refundRequest)throw Error('진행 중인 환불을 먼저 확인해 주세요.')
  if(charge?.data.payapp&&(fields.amount!==charge.data.amount||settlement?.refund))throw Error('페이앱 결제는 페이앱에서 금액 및 환불을 확인해 주세요.');
  if(payappPending(charge?.data)&&['취소','불참','완료'].includes(fields.status||''))throw Error('페이앱 결제 상태를 먼저 확인해 주세요.');
  const cancelling=old?.data.status==='예약' && ['취소','불참'].includes(fields.status||'')
  if(settlement){
    if(!charge||charge.data.version!==settlement.version)throw Error('수납 내역이 변경되었습니다. 다시 확인해 주세요.')
    if(settlement.refund){
      const receipt=charge.data.payments?.filter(p=>!p.voided&&!p.switched&&p.direction==='receipt').at(-1)
      if(!receipt||String(settlement.refund.date)<receipt.date)throw Error('환불일은 입금일 이후로 선택해 주세요.')
      settlement.refund.method=receipt.method
      if(!cancelling||charge.data.payments?.some(p=>p.id===settlement.refund?.paymentId))throw Error('환불 기록을 다시 확인해 주세요.')
      charge.data=addPayment(charge.data,settlement.refund)
    }
  }
  const totals = charge ? chargeTotals(charge.data) : { received: 0, refunded: 0, net: 0 };
  if ((fields.amount || 0) < totals.received) {
    throw new Error('일정 비용을 이미 수납한 금액보다 낮출 수 없습니다. 환불은 수납 화면에 기록해 주세요.');
  }
  if (['취소','불참'].includes(fields.status||'') && totals.net > 0 && !retainPayment) {
    throw new Error('이미 수납된 일정입니다. 먼저 수납 화면에서 환불을 기록한 뒤 일정을 취소해 주세요.');
  }
  if (['취소','불참'].includes(old?.data.status||'') && !['취소','불참'].includes(fields.status||'') && totals.refunded > 0) {
    throw new Error('환불한 일정은 복원할 수 없습니다. 재예약은 새 일정으로 등록해 주세요.');
  }
  const id = old?.id || requestId;
  const chargeId = charge?.id || chargeIdFor(id);
  const manuallyArchived = charge?.data.archived === true && charge.data.archiveSource === 'manual';
  const chargeFields: Partial<Operation> = {
    clientId: fields.clientId, clientName: fields.clientName,
    title: fields.title || '상담 일정', memo: fields.memo || '',
    date: seoulDate(fields.startAt!), amount: fields.amount || 0,
    sessionNo: fields.sessionNo,
    archived: ['취소','불참'].includes(fields.status||'') || manuallyArchived,
    archiveSource: manuallyArchived ? 'manual' : ['취소','불참'].includes(fields.status||'') ? 'appointment' : undefined,
  };
  const updatedAt = new Date().toISOString();
  const appointmentData = old
    ? { ...old.data, ...fields, chargeId, version: old.data.version + 1, updatedAt }
    : newOperation('aude-appointment', { ...fields, chargeId }, id);
  let chargeData = charge
    ? { ...charge.data, ...chargeFields, version: charge.data.version + 1, updatedAt }
    : newOperation('aude-charge', chargeFields, chargeId);

  if (!old && prepayment && fields.status !== '취소') {
    const {date,time,depositor}=prepayment;
    if(!validDate(date)||typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
      ||date+'T'+time>seoulLocal(new Date().toISOString()))throw Error('실제 입금된 날짜와 시간을 확인해 주세요.');
    if(typeof depositor!=='string'||!depositor.trim()||depositor.length>60)throw Error('입금자명을 확인해 주세요.');
    chargeData = addPayment(chargeData, {
      paymentId: requestId, direction: 'receipt', amount: fields.amount,
      method: paymentMethods[1], date, evidence:'확인 필요',
    });
    chargeData.payments=chargeData.payments!.map(p=>({...p,time,depositor:depositor.trim()}));
  }

  // A single PostgreSQL transaction checks both versions and commits both rows.
  // Deliberately no sequential-write fallback when the migration is unavailable.
  const response = await supabaseAdminRequest(cancelling?'/rest/v1/rpc/aude_finish_cancellation':'/rest/v1/rpc/save_aude_appointment', {
    method: 'POST',
    body: JSON.stringify({
      appointment_id: id, appointment_data: appointmentData,
      appointment_version: old?.data.version ?? null,
      charge_id: chargeId, charge_data: chargeData,
      charge_version: charge?.data.version ?? null,
    }),
  }).catch(() => {
    throw new Error('일정과 수납을 함께 저장하지 못했습니다. 최신 기록을 확인한 뒤 다시 시도해 주세요. 문제가 계속되면 DB 저장 설정을 확인해 주세요.');
  });
  const saved = await response.json() as { appointment: OperationRow; charge: OperationRow };
  if (!trustedOperation(saved.appointment) || !trustedOperation(saved.charge)) {
    throw new Error('저장 결과를 확인하지 못했습니다. 같은 창에서 다시 시도해 주세요.');
  }
  let meetWarning=false
  if(autoMeet&&saved.appointment.data.status==='예약'&&!saved.appointment.data.meet&&Date.parse(saved.appointment.data.startAt!)+(saved.appointment.data.duration||60)*60000>Date.now()){
    try{
      const latest=await getOperation(saved.appointment.id)
      if(latest.data.version!==saved.appointment.data.version)throw Error('일정 변경')
      const link=await createMeetLink()
      if(link)saved.appointment=await updateOperation(latest,{...latest.data,meet:link})
      else meetWarning=true
    }catch{meetWarning=true}
  }
  let consentWarning=false
  if(saved.appointment.data.kind==='개인상담'&&saved.appointment.data.status==='예약'){
    try{
      const response=await supabaseAdminRequest('/rest/v1/rpc/aude_first_consent',{method:'POST',body:JSON.stringify({case_id:fields.clientId,doc:defaults.find(d=>d.key==='session')})})
      const packetId=await response.json()
      if(typeof packetId==='string'){
        const [m]=await (await supabaseAdminRequest('/rest/v1/aude_members?select=id&linked_case=eq.'+fields.clientId+'&withdrawn_at=is.null')).json()
        if(m)await notifyConsent(m.id,packetId).catch(()=>false)
      }
    }catch{consentWarning=true}
  }
  let notice=''
  if(saved.appointment.data.status==='예약'&&!saved.charge.data.archived&&chargeTotals(saved.charge.data).due===0&&(!old||old.data.startAt!==fields.startAt||old.data.status!=='예약')){
    try{
      const [m]=await (await supabaseAdminRequest('/rest/v1/aude_members?select=id&linked_case=eq.'+fields.clientId)).json()
      if(m)notice=await notify(m.id,'BOOKING',id+'-'+saved.appointment.data.version)?'예약 알림 접수':'외부 알림 미발송'
    }catch{notice='예약 알림 미확인'}
  }
  return { ...saved.appointment, linkedCharge: saved.charge,consentWarning,meetWarning,notice };
}
