import {randomBytes,randomUUID} from 'node:crypto'
import {supabaseAdminRequest as db} from './supabase'
import {getOperation,updateOperation} from './operations'
import {visitActionHint,cleared,rules,refundAmount,chargeTotals,type OperationRow} from './operations-model'
import {providerLink} from './payapp-protocol'
import {validId} from './tat'

export const payappEnabled=()=>process.env.AUDE_PAYAPP_ENABLED==='true'
export async function rpc(name:string,args:object){
 const r=await db('/rest/v1/rpc/'+name,{method:'POST',body:JSON.stringify(args)})
 const text=await r.text()
 return text?JSON.parse(text):null
}
function config(){
 const base=process.env.AUDE_PAYAPP_RELAY_URL?.replace(/\/$/,'')
 const token=process.env.AUDE_PAYAPP_RELAY_TOKEN?.trim()
 if(base!=='https://relay.audecounseling.com/payapp'||!token||!/^[0-9a-f]{64}$/.test(token))throw Error('페이앱 서버 설정을 확인해 주세요.')
 return {base,token}
}
async function relay(path:'health'|'request',payload?:object){
 const {base,token}=config()
 return fetch(base+'/'+path,{method:payload?'POST':'GET',headers:{'X-Aude-PayApp-Token':token,'Content-Type':'application/json'},...(payload?{body:JSON.stringify(payload)}:{}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(payload?18000:6000)})
}
export async function payappHealth(){
 try{const r=await relay('health'),h=await r.json();return {cancelSupported:r.ok&&h.version==="1.1.0",ready:r.ok&&h.ready===true,live:r.ok&&h.live===true,enabled:payappEnabled()}}catch{return {cancelSupported:false,ready:false,live:false,enabled:payappEnabled()}}
}
export async function inspectPayment(row:OperationRow){
 const h=await payappHealth()
 let eligible=false
 if(row.data.type==='aude-charge'&&row.data.clientId&&validId(row.data.clientId)&&!row.data.archived&&!row.data.payapp&&cleared(row.data)&&chargeTotals(row.data).due>=1000){
  const list=await (await db('/rest/v1/aude_members?select=id&linked_case=eq.'+row.data.clientId+'&preview=eq.false&withdrawn_at=is.null&phone_verified_at=not.is.null&limit=1')).json()
  eligible=list.length===1
 }
 return {row,...h,eligible}
}
export async function requestPayment(chargeId:string,version:number){
 const row=await getOperation(chargeId)
 if(row.data.type!=='aude-charge'||row.data.version!==version||row.data.payapp||row.data.archived||!cleared(row.data)||chargeTotals(row.data).due<1000)throw Error('결제 항목을 다시 확인해 주세요.')
 const health=await payappHealth()
 if(!health.enabled||!health.ready||!health.live)throw Error('실결제가 아직 잠겨 있어요.')
 const id=randomUUID(),nonce=randomBytes(32).toString('hex')
 let info:{phone:string;amount:number}
 try{info=await rpc('aude_payapp_begin',{p_charge:chargeId,p_version:version,p_id:id,p_nonce:nonce})}catch{throw Error('결제 요청을 준비하지 못했습니다. 내담자 인증과 기존 결제 상태를 확인해 주세요.')}
 let state:'unknown'|'requested'|'rejected'='unknown',mul:string|null=null,url:string|null=null
 try{
  const r=await relay('request',{id,nonce,amount:info.amount,phone:info.phone}),v=await r.json()
  if(r.ok&&v.state==='accepted'&&typeof v.mulNo==='string'&&/^\d{1,30}$/.test(v.mulNo)&&providerLink(v.payUrl)){
   state='requested';mul=v.mulNo;url=v.payUrl
  }else if(r.status===422&&v.state==='rejected')state='rejected'
 }catch{/* Uncertain provider outcome: do not make a second request. */}
 try{await rpc('aude_payapp_result',{p_id:id,p_state:state,p_mul:mul,p_url:url})}catch{/* Durable sending state prevents a second charge. */}
 return getOperation(chargeId)
}
export async function memberPaymentLinks(memberId:string){
 if(!validId(memberId))return new Map<string,string>()
 try{
  const list=await (await db('/rest/v1/aude_payapp_intents?select=charge_id,pay_url&member_id=eq.'+memberId+'&state=eq.requested')).json() as {charge_id:string;pay_url:string}[]
  return new Map(list.filter(r=>providerLink(r.pay_url)).map(r=>[r.charge_id,r.pay_url]))
 }catch{return new Map<string,string>()}
}

export async function cancelPayment(id:string,version:number,action:unknown,amount:number,intent:string,meta?:{reason:string;basis:string;visit?:string;version?:number;status?:string}){
 const row=await getOperation(id),d=row.data,p=d.payapp
 if(d.type!=='aude-charge'||d.refundRequest||(d.archived&&d.archiveSource!=='appointment')||d.version!==version||!p||p.id!==intent||p.amount!==d.amount||!Number.isSafeInteger(amount))throw Error('최신 결제 내역을 확인해 주세요.')
 const t=chargeTotals(d)
 if(action==='withdraw'){
  if(p.state!=='requested'||amount!==0||t.received!==0)throw Error('미결제 요청만 취소할 수 있어요.')
 }else if(action!=='refund'||!['paid','partial'].includes(p.state)||t.received!==p.amount||amount<=0||amount>t.net||!d.payments?.some(r=>r.id===p.id&&r.provider==='payapp'&&!r.voided&&r.direction==='receipt'&&r.amount===p.amount)){
  throw Error('환불 가능 금액과 결제 상태를 확인해 주세요.')
 }
 const h=await payappHealth()
 if(!h.enabled||!h.live||!h.ready||!h.cancelSupported)throw Error('중계 서버 업데이트와 연결 상태를 확인해 주세요.')
 let locked:OperationRow|undefined
 if(action==='refund'){
  if(!meta||typeof meta.reason!=='string'||!meta.reason.trim()||meta.reason.length>500||!rules.includes(meta.basis)||
    refundAmount(t.received,t.net,meta.basis,String(amount))!==amount)throw Error('환불 기준과 사유를 확인해 주세요.')
  const {visit,status,version:visitVersion}=meta
  if(status!==undefined){
   if(!visit||!validId(visit)||!['취소','불참'].includes(status))throw Error('일정을 확인해 주세요.')
   const a=(await getOperation(visit)).data
   if(d.archived||a.type!=='aude-appointment'||a.status!=='예약'||a.version!==visitVersion||a.chargeId!==id||a.clientId!==d.clientId)throw Error('변경된 일정을 다시 확인해 주세요.')
   const hint=visitActionHint(Date.parse(a.startAt!),a.duration||60,status)
   if(hint)throw Error(hint)
  }
  locked=await updateOperation(row,{...d,refundRequest:{intent,amount,reason:meta.reason.trim(),basis:meta.basis,visit,status,version:visitVersion}})
 }
 const r=await relay('request',{action:'cancel',id:p.id,refunded:action==='withdraw'?-1:t.refunded,amount})
 if(r.status===422&&locked)await updateOperation(locked,{...locked.data,refundRequest:undefined})
 if(r.status===422)throw Error('취소가 거절됐어요. 정산 여부와 거래 내역을 페이앱 판매자센터에서 확인해 주세요.')
 if(!r.ok||(await r.json()).state!=='accepted')throw Error('이미 요청했거나 결과가 불확실해요. 판매자센터에서 확인해 주세요.')
 return getOperation(id)
}
