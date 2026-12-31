import Link from 'next/link'
import {ArrowRight,ArrowUpRight,Clock3} from 'lucide-react'
import {Cancel} from './History'

import {kakaoChat} from '../office-contact'
import './progress.css'

export type Intake={id:string;state:string;sent_at:string;service:string;body:string}
type Booking={id:string;kind:string;start:string;paymentPending?:boolean}
type Paper={created_at:string;signed_at:string|null}
const day=(s:string)=>new Date(s).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric'})
export function Done({service}:{service:string;auto:boolean}){
 return <section className="arBlock auDone" role="status">
 <div className="auReceiptBrand" lang="en">AUDE<span>Psychological Counseling</span></div>
 <h1>신청이 완료되었습니다.</h1>
 <p>신청해 주셔서 감사합니다.</p>
 <p>카카오톡 채널에 성함을 남겨 주시면<br/>{service==='심리검사'?'검사':'상담'} 일정을 안내해 드리겠습니다.</p>
 <a href={kakaoChat} target="_blank" rel="noopener noreferrer">카카오톡으로 일정 조율하기 <ArrowUpRight size={17} aria-hidden="true"/></a>
 <Link replace href="/account">나의 상담실로 이동 <ArrowRight size={15} aria-hidden="true"/></Link>
 </section>
}
export function Progress({row,booking,paper,waiting}:{row?:Intake;booking?:Booking;paper?:Paper;waiting:string[]}){
 if(!row&&!booking)return null
 const pending=row&&['신규','확인','보류'].includes(row.state)
 const steps:[string,string][]=[]
 if(row){
  steps.push(['신청',day(row.sent_at)])
  steps.push([pending?({신규:'접수 대기',확인:'검토 중',보류:'보류'}[row.state]||row.state):'접수 완료',''])
  if(!pending&&paper&&row.service==='counseling'){
   steps.push(['동의 요청',day(paper.created_at)])
   steps.push([paper.signed_at?'서명 완료':'서명 대기',paper.signed_at?day(paper.signed_at):''])
  }
 }
 if(booking)steps.push([booking.paymentPending?'결제 대기':'예약 확정',day(booking.start)])
 const target=booking?.id||row!.id
 const asked=waiting.includes(target)

 if(asked)steps.push(['취소 요청',''])
 return <section className="auProgress">
 <div><strong>{booking?.kind||(row?.service==='assessment'?'심리검사':'개인상담')}</strong>
 {booking&&<small>　{new Date(booking.start).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',hour:'numeric',minute:'2-digit'})}</small>}</div>
 {steps.length>1?<ol>{steps.map(([title,date],i)=><li key={i} aria-current={i===steps.length-1?'step':undefined}><span>{title}</span><small>{date}</small></li>)}</ol>:<strong style={{alignSelf:'center',color:'#4b643e'}}>{booking?.paymentPending?'결제 대기':'예약 확정'}</strong>}
 <div className="auContact">
 {asked?<span className="auWaiting"><Clock3 size={15}/>취소 요청 검토 중</span>:<Cancel id={target} type={booking?'appointment':pending?undefined:'application'}/>}
 <a href={kakaoChat} target="_blank" rel="noreferrer">상담자 연락 ↗</a></div>
 </section>
}

