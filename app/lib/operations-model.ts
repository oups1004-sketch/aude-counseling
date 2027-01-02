export const operationTypes=['aude-appointment','aude-charge','aude-expense'] as const;
export type OperationType=typeof operationTypes[number];
export const appointmentKinds=['개인상담','해석상담','투사검사 실시'] as const;
export const appointmentStatuses=['예약','완료','취소','불참'] as const;
export const paymentMethods=['아우데 사업자 계좌','상담자 이성민 계좌','카드결제'] as const;
export const evidenceStatuses=['확인 필요','처리 완료','해당 없음'] as const;
export const expenseCategories=['검사·상담 자료비','소모품·비품','교육·수련·학회비','홍보·웹서비스','기타'] as const;
export const financeAccounts = ['aude','counselor','unknown'] as const;
export type FinanceAccount=typeof financeAccounts[number];
export type AccountFilter=FinanceAccount|'all';
export const accountLabel=(account:AccountFilter)=>({all:'전체 계좌',aude:'아우데 계좌',counselor:'이성민 계좌',unknown:'미지정'}[account]);
export function paymentAccount(p:{method:string;account?:string}):FinanceAccount { return p.method==='페이앱'||p.method==='카드결제'||p.method===paymentMethods[0]?'aude':p.method===paymentMethods[1]?'counselor':'unknown'; }
export function expenseAccount(d:{account?:string}):FinanceAccount { return d.account==='aude'||d.account==='counselor'?d.account:'unknown'; }
export function paymentLabel(p:{method:string}) { if(p.method==='페이앱')return '아우데 · 페이앱';const a=paymentAccount(p);return a==='unknown'?p.method:accountLabel(a).replace(' 계좌','')+' · '+(p.method==='카드결제'?'카드':'이체'); }
export type PayAppState='sending'|'requested'|'unknown'|'rejected'|'cancelled'|'paid'|'partial'|'refunded'|'review';
export const payappPending=(d?:Operation)=>!!d?.payapp&&['sending','requested','unknown','review'].includes(d.payapp.state);
export type Payment={switched?:boolean;basis?:string;depositor?:string;time?:string;provider?:'payapp';batchId?:string;receiptId?:string;voidReason?:string;voidedAt?:string;account?:FinanceAccount;id:string;date:string;amount:number;direction:'receipt'|'refund';method:string;evidence:string;memo:string;refundReason?:string;voided?:boolean};
export type Attachment={id:string;name:string;mime:string;size:number};
export type Operation={checkVisit?:boolean;refundRequest?:{intent:string;amount:number;reason:string;basis:string;visit?:string;version?:number;status?:string};deletedAt?:string;payapp?:{id:string;state:PayAppState;amount:number};memoHistory?:{at:string;memo:string}[];examOrder?:string;meet?:string;meetPlanned?:boolean;stockPurchase?:import("./assessment-hub-model").StockMovement;purchaseMethod?:string;account?:FinanceAccount;type:OperationType;creationNonce:string;creationSignature:string;version:number;clientId?:string;clientName?:string;title:string;memo:string;startAt?:string;duration?:number;kind?:string;status?:string;sessionNo?:number;assessmentKeys?:string[];chargeId?:string;date?:string;amount?:number;payments?:Payment[];category?:string;attachments?:Attachment[];archived?:boolean;archiveSource?:'manual'|'appointment';updatedAt?:string};
export type OperationRow={paymentState?:string;cancelRequest?:{at:string;reason:string};id:string;created_at:string;data:Operation};
export type Operations={appointments:OperationRow[];charges:OperationRow[];expenses:OperationRow[]};
const dayFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'})
export function seoulDate(value:Date|string=new Date()){
 const date=new Date(value)
 return Number.isNaN(date.getTime())?'Invalid Date':dayFormat.format(date)
}
export function seoulLocal(value:string){return new Date(Date.parse(value)+9*3600000).toISOString().slice(0,16);}
export function won(n:number){return n.toLocaleString('ko-KR')+'원';}
export function validDate(value:unknown):value is string {if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const d=new Date(value+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===value&&value>='2000-01-01'&&value<='2100-12-31';}
export function amount(value:unknown,positive=false){if(typeof value!=='number'||!Number.isSafeInteger(value)||value<(positive?1:0)||value>1000000000)throw new Error('금액은 0~10억 원 범위의 정수로 입력해 주세요.');return value;}
export function text(value:unknown,label:string,max:number,required=false){if(typeof value!=='string'||value.length>max||(required&&!value.trim()))throw new Error(label+'을 확인해 주세요.');return value.trim();}
export function chargeTotals(d:Operation){const payments=(d.payments||[]).filter(p=>!p.voided&&!p.switched);const received=payments.filter(p=>p.direction==='receipt').reduce((n,p)=>n+p.amount,0),refunded=payments.filter(p=>p.direction==='refund').reduce((n,p)=>n+p.amount,0);return {received,refunded,net:received-refunded,due:d.archived?0:Math.max(0,(d.amount||0)-received)};}
export function accountNet(d:Operation,account:AccountFilter){return (d.payments||[]).filter(p=>!p.voided&&(account==='all'||paymentAccount(p)===account)).reduce((n,p)=>n+(p.direction==='receipt'?p.amount:-p.amount),0);}
export function chargeStatus(d:Operation){const t=chargeTotals(d);return d.archived?'취소':t.refunded?(t.net===0?'전액 환불':'부분 환불'):t.received>=(d.amount||0)?'수납 완료':t.received?'일부 수납':'미수납';}
export function monthTotals(data:Operations,month:string,account:AccountFilter='all'){let received=0,refunded=0;for(const row of data.charges)for(const p of row.data.payments||[])if(!p.voided&&p.date.startsWith(month)&&(account==='all'||paymentAccount(p)===account)){if(p.direction==='receipt')received+=p.amount;else refunded+=p.amount;}const spent=data.expenses.filter(r=>!r.data.archived&&r.data.date?.startsWith(month)&&(account==='all'||expenseAccount(r.data)===account)).reduce((n,r)=>n+(r.data.amount||0),0);const unpaid=data.charges.filter(r=>chargeTotals(r.data).due>0);return {received,refunded,net:received-refunded,spent,balance:received-refunded-spent,due:unpaid.reduce((n,r)=>n+chargeTotals(r.data).due,0),unpaidCount:unpaid.length};}
export function overlaps(a:Operation,b:Operation){return a.status==='예약'&&b.status==='예약'&&Date.parse(a.startAt!)<Date.parse(b.startAt!)+(b.duration||60)*60000&&Date.parse(b.startAt!)<Date.parse(a.startAt!)+(a.duration||60)*60000;}



// Legacy refunds had no receipt reference. Consume those oldest-first.
export function balances(d:Operation){
 const entries=(d.payments||[]).filter(p=>!p.voided&&!p.switched)
 const amounts=new Map(entries.filter(p=>p.direction==='receipt').map(p=>[p.id,p.amount]))
 let legacy=0
 for(const p of entries)if(p.direction==='refund'){
  if(p.receiptId&&amounts.has(p.receiptId)) amounts.set(p.receiptId,amounts.get(p.receiptId)!-p.amount)
  else legacy+=p.amount
 }
 return entries.filter(p=>p.direction==='receipt').map(p=>{
  const n=amounts.get(p.id)!,used=Math.min(n,legacy)
  legacy-=used
  return {p,left:n-used}
 })
}
export function allocate(values:number[],target:number){
 const total=values.reduce((a,b)=>a+b,0)
 let n=0,assigned=0
 return values.map(value=>{
  n+=value
  const next=total?Number((BigInt(n)*BigInt(target)+BigInt(Math.floor(total/2)))/BigInt(total)):0
  const share=next-assigned
  assigned=next
  return share
 })
}
export const corrections=['중복 등록','금액 오입력','내담자 오선택','기타']

export function manualReceipt(p:Payment){
 return p.direction==='receipt'&&!p.provider&&paymentMethods.some(m=>m===p.method)
}
export function correctableReceipt(d?:Operation){
 if(!d||d.type!=='aude-charge'||d.payapp||!d.payments?.every(p=>p.switched||manualReceipt(p)))return
 const active=d.payments.filter(p=>!p.voided&&!p.switched)
 return active.length===1?active[0]:undefined
}

export const rules=['2시간 전까지 (100%)','2시간 미만 (70%)','노쇼 (50%)','기타 (직접 입력)']
export function refundAmount(original:number,remaining:number,basis:string,custom:string){
 const rate=[100,70,50][rules.indexOf(basis)]
 return rate?Math.max(0,Math.round(original*rate/100)-(original-remaining)):basis===rules[3]?Number(custom):0
}

export function cleared(d:Operation){
 return (d.payments||[]).every(p=>!p.provider&&(p.switched||p.voided&&manualReceipt(p)))
}

export function visitActionTime(start:number, duration:number, status:string){
  return start + (status==='완료' ? duration : 20)*60000
}

export function visitActionHint(start:number, duration:number, status:string, now=Date.now()){
  if(status!=='완료' && status!=='불참')return ''
  if(now>=visitActionTime(start,duration,status))return ''
  return status==='완료'?'일정 종료 후 완료할 수 있어요.':'일정 시작 20분 후부터 불참 처리할 수 있어요.'
}

export function calendarState(visit:Operation,bill?:Operation){
  if(visit.status==='완료')return '상담 완료'
  if(visit.status==='취소')return '일정 취소'
  if(visit.status==='불참')return '불참'
  if(!bill?.amount)return '예약'
  if(payappPending(bill))return '결제 대기'
  const {net,refunded}=chargeTotals(bill)
  if(refunded)return net>0?"부분 환불":"전액 환불"
  return net>=bill.amount?'결제 완료':net>0?'일부 수납':'예약'
}
