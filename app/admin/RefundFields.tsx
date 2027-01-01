import {Check,PenLine} from 'lucide-react'
import {rules,won,refundAmount,seoulDate,seoulLocal} from '../lib/operations-model'
import {useState} from 'react'
export function useRefund(original:number,remaining:number){
 const [basis,pick]=useState(''),[custom,type]=useState(''),[reason,write]=useState('')
 const amount=refundAmount(original,remaining,basis,custom)
 const valid=Number.isSafeInteger(amount)&&amount>0&&amount<=remaining&&!!reason.trim()
 return {original,remaining,basis,pick,custom,type,reason,write,amount,valid,reset(){pick('');type('');write('')}}
}
export default function RefundFields({f,manual=false,min,personal=true}:{f:ReturnType<typeof useRefund>;manual?:boolean;min?:string;personal?:boolean}){
 const {original,remaining,basis,amount}=f
 const [now]=useState(()=>seoulLocal(new Date().toISOString()))
 return <div className="refundSheet">
  <div className="refundTop"><span>환불 가능 금액</span><strong>{won(remaining)}</strong></div>
  {original>remaining&&<small>최초 {won(original)} · 이미 환불한 금액 {won(original-remaining)}</small>}
  <div role="group" aria-label="환불 기준" className="ruleList">
   {rules.map((r,i)=>!personal&&i!==0&&i!==3?null:<button key={r} type="button" aria-pressed={basis===r} onClick={()=>f.pick(r)}>
    <span className="ruleName"><i aria-hidden="true">{basis===r&&<Check size={13} strokeWidth={3}/>}</i>{!personal&&i===0?'전액 (100%)':r}</span><b>{i<3?won(refundAmount(original,remaining,r,'')):<PenLine size={16} aria-hidden="true"/>}</b>
   </button>)}
  </div>
  {basis===rules[3]&&<label>이번 환불액<input autoFocus inputMode="numeric" required placeholder="금액 입력" value={f.custom?won(Number(f.custom)).slice(0,-1):''} onChange={e=>{const v=e.target.value.replace(/[,원\s]/g,'');if(/^\d{0,10}$/.test(v))f.type(v)}}/>
   <small>{amount>remaining?'환불 가능 금액을 초과했어요.':won(amount)+' / '+won(original)+' · '+Number((amount/original*100).toFixed(2))+'%'}</small></label>}
  {basis&&amount===0&&basis!==rules[3]&&<small>이 기준으로 추가 환불할 금액이 없어요.</small>}
  <label>환불 사유<textarea name="refundReason" required maxLength={500} rows={2} placeholder="사유를 입력해 주세요" value={f.reason} onChange={e=>f.write(e.target.value)}/></label>
  {manual&&<div className="opsFormGrid"><label>환불일<input name="date" required type="date" min={min} max={seoulDate()} defaultValue={now.slice(0,10)}/></label><label>환불 시간<input name="time" required type="time" defaultValue={now.slice(11)}/></label></div>}
  {!!amount&&amount<=remaining&&<div className="refundTop"><span>환불 후 남는 금액</span><b>{won(remaining-amount)}</b></div>}
 </div>
}
