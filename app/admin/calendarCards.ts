import type {OperationRow} from '../lib/operations-model'
export function visibleName(value:string|undefined,privateMode:boolean){
 const name=(value||'미등록').replace(/^\[가상\]\s*/,'')
 if(!privateMode)return name
 const letters=Array.from(name)
 return letters.length<2?'○':letters[0]+'○'.repeat(Math.min(3,Math.max(1,letters.length-2)))+(letters.length>2?letters.at(-1):'')
}
export function cardLabel({data:d}:OperationRow){
 if(d.status==='취소'||d.status==='불참')return d.status
 if(d.kind==='해석상담')return '해석'
 if(d.kind==='투사검사 실시')return '검사'
 return d.sessionNo?d.sessionNo+'회기':'상담'
}
export function firstVisits(rows:OperationRow[]){
 const inactive=(r:OperationRow)=>['취소','불참'].includes(r.data.status||'')
 return [...rows.filter(r=>!inactive(r)),...rows.filter(inactive)].slice(0,3)
}
