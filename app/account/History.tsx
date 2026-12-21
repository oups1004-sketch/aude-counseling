'use client'
import {useState,useEffect} from 'react'
import {useFormStatus} from 'react-dom'
import {useRouter} from 'next/navigation'
import {cancel} from './cancel'

function Submit({booking}:{booking:boolean}){
 const {pending}=useFormStatus()
 return <button disabled={pending}>{pending?'처리 중…':booking?'취소 요청 보내기':'신청 취소 확정'}</button>
}
export function Cancel({id,start,paid}:{id:string;start?:string;paid?:boolean}){
 const [reason,set]=useState('')
 return <details><summary>{start?paid?'예약 취소 및 환불 요청':'예약 취소 요청':'신청 취소'}</summary>
 <form action={cancel.bind(null,id,!!start)}>
 {start&&<input type="hidden" name="start" value={start}/>}
 <label>취소 사유 (선택)
 <select name="reason" value={reason} onChange={e=>set(e.target.value)}>
 <option value="">선택하지 않음</option>
 {['일정이 맞지 않아요.','개인적인 사정이 생겼어요.','조금 더 고민하고 싶어요.','기타'].map(s=><option key={s}>{s}</option>)}
 </select></label>
 {reason==='기타'&&<textarea name="other" aria-label="기타 사유" rows={2} maxLength={300}/>}
 <small>{start?'1:1 대화로 요청을 보내요. 상담자가 확인할 때까지 예약과 결제 상태는 유지돼요.':'취소한 신청은 되돌릴 수 없어요.'}</small>
 <Submit booking={!!start}/>
 </form></details>
}
export default function History({applications,visits,initial}:{applications:React.ReactNode;visits:React.ReactNode;initial:boolean}){
 const [active,show]=useState(initial)
 const router=useRouter()
 useEffect(()=>{
 const refresh=()=>{if(!document.hidden)router.refresh()}
 const timer=setInterval(refresh,60000)
 window.addEventListener('focus',refresh)
 return ()=>{clearInterval(timer);window.removeEventListener('focus',refresh)}
 },[router])
 return <div className="roomHistory"><nav>{['신청 내역','상담 내역'].map((label,i)=><button key={label} aria-pressed={active===!!i} onClick={()=>show(!!i)}>{label}</button>)}</nav>
 {active?visits:applications}</div>
}
