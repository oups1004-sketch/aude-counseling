'use client'
import {useState,useEffect,useRef,useId} from 'react'
import {useFormStatus} from 'react-dom'
import {useRouter} from 'next/navigation'
import './progress.css'
import {cancel,requestCancel} from './cancel'

function Submit({label}:{label:string}){
 const {pending}=useFormStatus()
 return <button type="submit" disabled={pending}>{pending?'처리 중…':label}</button>
}
export function Cancel({id,type}:{id:string;type?:'appointment'|'application'}){
 const ref=useRef<HTMLDialogElement>(null)
 const title=useId()
 const subject=type==='appointment'?'예약':'신청'
 const label=subject+(type?' 취소 요청':' 취소')
 return <>
 <button type="button" className="auCancelOpen" onClick={()=>ref.current?.showModal()}>{label}</button>
 <dialog className="auCancelModal" ref={ref} aria-labelledby={title} onClose={()=>ref.current?.querySelector('form')?.reset()}>
 <form action={type?requestCancel.bind(null,type,id):cancel.bind(null,id)}>
 <h2 id={title}>{subject} 취소를 {type?'요청':'확정'}하시겠어요?</h2>
 <p>{type?'센터 확인 후 취소가 확정됩니다. 결제한 경우 환불 기준이 적용됩니다.':'취소한 신청은 되돌릴 수 없어요.'}</p>
 <label>취소 사유 (선택)<textarea name="reason" maxLength={300} rows={3} placeholder="간단히 남겨 주세요."/></label>
 <footer><button type="button" onClick={()=>ref.current?.close()}>돌아가기</button><Submit label={label}/></footer>
 </form></dialog></>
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
