import {chargeTotals,seoulDate,type OperationRow} from './operations-model'
export function summarizeSystem(rows:OperationRow[],now=Date.now()){
 const pending=rows.filter(({data:d})=>d.type==='aude-charge'&&!d.archived&&d.payapp?.state==='requested'&&chargeTotals(d).due>0)
 const uncertain=rows.filter(({data:d})=>d.type==='aude-charge'&&!d.archived&&['sending','unknown','review'].includes(d.payapp?.state||'')).length
 const upcoming=rows.map(r=>r.data).filter(d=>d.type==='aude-appointment'&&!d.archived&&d.status==='예약'&&Date.parse(d.startAt||'')+(d.duration||60)*60000>now)
 const ready=upcoming.filter(d=>/^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(d.meet||''))
 const missing=upcoming.filter(d=>d.meetPlanned===true&&!ready.includes(d))
 const unclassified=upcoming.filter(d=>d.meetPlanned===undefined&&!ready.includes(d))
 return {pay:{pending:pending.length,amount:pending.reduce((n,r)=>n+chargeTotals(r.data).due,0),uncertain},
 meet:{planned:ready.length+missing.length,ready:ready.length,missing:missing.length,unknown:unclassified.length,today:[...ready,...missing].filter(d=>seoulDate(d.startAt!)===seoulDate(new Date(now))).length}}
}
