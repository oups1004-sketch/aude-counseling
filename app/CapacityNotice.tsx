'use client'
import {useEffect,useRef} from 'react'
import {CalendarDays,MessageCircle,ArrowUpRight} from 'lucide-react'
import {notice,unavailable,type Intake} from './intake'
import './capacity-notice.css'

export default function CapacityNotice({status}:{status?:Intake}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
  const el=ref.current!
  const show=()=>{if(!el.open){el.showModal();el.querySelector("h2")?.focus()}}
  window.addEventListener('aude-counseling-closed',show)
  return()=>window.removeEventListener('aude-counseling-closed',show)
 },[])
 useEffect(()=>{if(status?.counselingOpen||status?.assessmentOpen)ref.current?.close()},[status])
 return <dialog ref={ref} className="audeNotice" aria-labelledby="noticeTitle" aria-describedby="noticeCopy" onClick={e=>{
  const r=e.currentTarget.getBoundingClientRect()
  if(e.target===e.currentTarget&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))e.currentTarget.close()
 }}>
 <div className="noticeSeal"><CalendarDays size={25} strokeWidth={1.45} aria-hidden="true"/></div>
 <small>AUDE COUNSELING</small>
 <h2 tabIndex={-1} id="noticeTitle">{!status||status===unavailable?'접수 상태를 확인해 주세요':'현재 신규 예약이 마감되었습니다.'}</h2>
 <p id="noticeCopy">{notice(status||unavailable,'both')}</p>
 <div className="noticeActions"><a href="https://pf.kakao.com/_leZDX/chat" target="_blank" rel="noopener noreferrer"><span><MessageCircle size={18} strokeWidth={1.8}/></span>카카오톡 문의하기<ArrowUpRight size={15}/></a>
 <button type="button" onClick={()=>ref.current?.close()}>확인</button></div>
 </dialog>
}
