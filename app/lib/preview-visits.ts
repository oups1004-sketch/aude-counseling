import {supabaseAdminRequest} from './supabase'
import {validId} from './tat'
import {seoulDate,type OperationRow,type Payment} from './operations-model'

type Visit={id:string;charge_id:string;member_id:string;case_id:string;starts_at:string;session_no:number;paid_on:string;amount:number;refunded_at:string|null;memo:string;member:{name:string;linked_case:string;preview:boolean;withdrawn_at:string|null}}

// Read-only fixtures. Never pass them into the ledger, reminders or payment handlers.
export async function previewVisits(caseId?:string,memberId?:string):Promise<OperationRow[]>{
 if((caseId!==undefined&&!validId(caseId))||(memberId!==undefined&&(!validId(memberId)||!caseId)))return []
 const url='/rest/v1/aude_preview_visits?select=*,member:aude_members!inner(name,preview,linked_case,withdrawn_at)&member.preview=is.true&member.withdrawn_at=is.null&order=starts_at.asc'
 try{
  const response=await supabaseAdminRequest(url+(caseId?'&case_id=eq.'+caseId:'')+(memberId?'&member_id=eq.'+memberId:''))
  const visits:Visit[]=await response.json()
  const rows:OperationRow[]=[]
  for(const v of visits){
   if(!v.member?.preview||v.member.withdrawn_at||v.member.linked_case!==v.case_id||(memberId&&v.member_id!==memberId)||(caseId&&v.case_id!==caseId))continue
   const chargeId='preview-'+v.charge_id
   const common={clientId:v.case_id,clientName:'[가상] '+v.member.name,title:'[가상] 개인상담 '+v.session_no+'회기',amount:v.amount,memo:v.memo,version:0,creationNonce:'',creationSignature:''}
   const created_at=v.paid_on+'T09:00:00+09:00'
   const receipt:Payment={id:chargeId+'-payment',date:v.paid_on,amount:v.amount,direction:'receipt',method:'카드결제',evidence:'해당 없음',memo:'가상 결제'}
   const payments=[receipt]
   if(v.refunded_at)payments.push({...receipt,id:chargeId+'-refund',receiptId:receipt.id,date:seoulDate(v.refunded_at),direction:'refund',memo:'가상 환불'})
   rows.push({id:'preview-'+v.id,created_at,data:{...common,type:'aude-appointment',chargeId,kind:'개인상담',sessionNo:v.session_no,startAt:v.starts_at,duration:60,status:v.refunded_at?'취소':'완료'}},
    {id:chargeId,created_at,data:{...common,type:'aude-charge',date:seoulDate(v.starts_at),payments,archived:!!v.refunded_at,archiveSource:v.refunded_at?'appointment':undefined}})
  }
  return rows
 }catch{console.warn('Unable to load preview visits');return []}
}
