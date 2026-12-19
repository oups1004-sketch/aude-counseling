import {bundle} from './exam-order'
import { seoulDate } from './operations-model';
import type { OperationRow } from './operations-model';
export type AssessmentEntry={plan?:ExamPlan;orderId?:string;examAppointmentId?:string;examTime?:string;examDone?:boolean;key:string;id:string;usage?:string;fee?:string;price?:number;chargeId?:string;completedDate?:string;scheduledDate?:string;source:'slot'|'tat'|'rorschach';clientId:string;clientName:string;service:string;testName:string;date:string;manualInterpretationDate:string;interpretationDate:string;scheduledAt:string;appointmentId:string;status:string;deletedAt?:string;stockItemId?:string;updatedAt?:string;legacyCompleted?:boolean};
export type StockItem={id:string;name:string;format:string;purchased:number;adjustment:number;used:number;remaining:number;movements:StockMovement[]};
export type StockMovement={id:string;itemId:string;name:string;format:string;date:string;quantity:number;amount?:number;kind:'purchase'|'initial'|'adjustment';note:string};
export function linkInterpretation(entry:AssessmentEntry,appointments:OperationRow[]):AssessmentEntry {
 const exam=entry.orderId&&appointments.find(r=>r.data.examOrder===entry.orderId&&r.data.clientId===entry.clientId&&!r.data.archived&&r.data.kind==='투사검사 실시'&&['예약','완료'].includes(r.data.status||''))
 const linked=appointments.filter(r=>r.data.clientId===entry.clientId&&(r.data.assessmentKeys||[]).includes(entry.key));
 const completed=linked.filter(r=>!r.data.archived&&r.data.status==='완료').sort((a,b)=>(a.data.startAt||'').localeCompare(b.data.startAt||''))[0];
 const reserved=linked.filter(r=>!r.data.archived&&r.data.status==='예약').sort((a,b)=>(a.data.startAt||'').localeCompare(b.data.startAt||''))[0];
 const interpretationDate=entry.manualInterpretationDate||(completed?.data.startAt?seoulDate(completed.data.startAt):'');
 const scheduledDate=linked.length?undefined:entry.scheduledDate;
 const done=!!interpretationDate||!!entry.legacyCompleted;
 return {...entry,scheduledDate,examAppointmentId:exam?exam.id:undefined,examDone:!!exam&&exam.data.status==='완료',examTime:exam&&exam.data.status==='예약'?exam.data.startAt:undefined,interpretationDate,scheduledAt:done?'':reserved?.data.startAt||(scheduledDate?scheduledDate+'T00:00:00+09:00':''),appointmentId:completed?.id||reserved?.id||'',status:done?'해석 완료':reserved||scheduledDate?'해석 예정':entry.status==='발송 전'&&!exam?'검사 대기':'검사 진행 중'};
}
export function stockSummary(movements:StockMovement[],entries:AssessmentEntry[],usage:Record<string,number>={}):StockItem[]{
 const items=new Map<string,StockItem>();
 for(const m of movements){const item=items.get(m.itemId)||{id:m.itemId,name:m.name,format:m.format,purchased:0,adjustment:0,used:0,remaining:0,movements:[]};if(m.kind!=='adjustment')item.purchased+=m.quantity;else item.adjustment+=m.quantity;item.movements.push(m);items.set(m.itemId,item);}
 // Deleted records retain consumption: deleting a record does not un-use a test code.
 for(const entry of entries)if(entry.stockItemId){const item=items.get(entry.stockItemId);if(item)item.used++;}
 for(const [id,n] of Object.entries(usage)){const item=items.get(id);if(item)item.used+=n;}
 return Array.from(items.values()).map(i=>({...i,remaining:i.purchased+i.adjustment-i.used})).sort((a,b)=>a.name.localeCompare(b.name,'ko'));
}


export function bookingGroup(entries:AssessmentEntry[], key:string){
 const anchor=entries.find(e=>e.key===key&&!e.deletedAt&&!e.appointmentId&&(e.orderId||['검사 진행 중','해석 예정'].includes(e.status))&&e.status!=='해석 완료');
 if(!anchor)return [];
 if(anchor.orderId)return entries.filter(e=>e.clientId===anchor.clientId&&e.orderId===anchor.orderId&&!e.deletedAt&&!e.appointmentId&&e.status!=='해석 완료')
 if(anchor.status==='해석 예정')return [anchor];
 return entries.filter(e=>e.clientId===anchor.clientId&&!e.deletedAt&&!e.appointmentId&&
   !e.orderId&&e.status==='검사 진행 중'&&e.usage===anchor.usage&&e.service===anchor.service);
}

export type ExamPlan='custom'|'basic'|'single'
export const planTitle={custom:'개인 맞춤형',basic:'기본 3종',single:'단일 검사'}
export function examPlan(names:string[],tailored:boolean):ExamPlan|undefined{
 if(tailored)return 'custom'
 if(names.length===bundle.length&&bundle.every(n=>names.includes(n)))return 'basic'
 if(names.length===1)return 'single'
}
export function interpretationMinutes(group:AssessmentEntry[],fallback:number){
 if(group.some(t=>t.plan==='custom'||t.plan==='basic')||bundle.every(n=>group.some(t=>t.testName===n)))return 80
 return group.length===1?40:fallback
}
