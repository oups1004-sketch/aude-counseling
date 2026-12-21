import {chargeTotals,type OperationRow,type Operation} from '../lib/operations-model'

export function sessions(ops:OperationRow[],now:number){
 const rows=ops.filter(({data:d})=>d.type==='aude-appointment'&&!d.archived&&d.startAt&&Number.isFinite(Date.parse(d.startAt))&&['예약','완료','취소','불참'].includes(d.status||''))
 .sort((a,b)=>Date.parse(a.data.startAt!)-Date.parse(b.data.startAt!)||a.id.localeCompare(b.id))
 const personal=rows.filter(({data:d})=>!(/검사|해석/.test(d.kind||'')))
 const done=personal.filter(r=>r.data.status==='완료')
 const planned=personal.filter(({data:d})=>d.status==='예약'&&Date.parse(d.startAt!)+(d.duration||60)*60000>now)
 const numbers=new Map([...done,...planned].map((r,i)=>[r.id,i+1]))
 return {rows,numbers,count:done.length,planned:planned.length,next:planned[0]?.data.startAt}
}
export function payment(d?:Operation){
 if(!d)return '결제 정보 없음'
 const t=chargeTotals(d)
 if(t.refunded)return t.net===0?'전액 환불':'부분 환불'
 if(d.archived&&!t.received)return '결제 취소'
 if(d.amount===0)return '무료'
 return t.received&&t.due===0?'결제 완료':t.received?'일부 결제':'결제 대기'
}
export const stamp=(s:string)=>new Date(s).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'})
