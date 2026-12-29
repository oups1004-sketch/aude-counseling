import Link from 'next/link'
import {Check} from 'lucide-react'
import {Cancel} from './History'
import {requestCancel} from './cancel'
import {kakaoChat} from '../office-contact'
import './progress.css'

export type Intake={id:string;state:string;sent_at:string;service:string;body:string}
type Booking={id:string;kind:string;start:string}
type Paper={created_at:string;signed_at:string|null}
const day=(s:string)=>new Date(s).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric'})
export function Done({service,auto}:{service:string;auto:boolean}){
 return <section className="arBlock auDone" role="status">
 <Check size={32} aria-hidden="true"/>
 <h1>{service} 신청이 완료되었어요.</h1>
 <p>신청 내용을 확인한 뒤 일정과 진행 방법을 안내해 드릴게요.</p>
 <p>{auto?'카카오톡으로 받은 신청 접수 알림톡에':'아래 카카오톡 채널에'} <strong>신청자 성함을 남겨 주세요.</strong><br/>{auto?'알림톡이 오지 않으면 아래 버튼을 이용해 주세요.':'메시지를 남기시면 같은 채팅방에서 일정을 조율할 수 있어요.'}</p>
 <a href={kakaoChat} target="_blank" rel="noreferrer">카카오톡으로 일정 조율하기 ↗</a>
 <Link replace href="/account">아우데룸에서 신청 상태 보기</Link>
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
 if(booking)steps.push(['예약 확정',day(booking.start)])
 const target=booking?.id||row!.id
 const asked=waiting.includes(target)
 const label=booking?'예약':'신청'
 if(asked)steps.push(['취소 요청',''])
 return <section className="auProgress">
 <div><strong>{booking?.kind||(row?.service==='assessment'?'심리검사':'개인상담')}</strong>
 {booking&&<small>　{new Date(booking.start).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',hour:'numeric',minute:'2-digit'})}</small>}</div>
 {steps.length>1?<ol>{steps.map(([title,date],i)=><li key={i} aria-current={i===steps.length-1?'step':undefined}><span>{title}</span><small>{date}</small></li>)}</ol>:<strong style={{alignSelf:'center',color:'#4b643e'}}>예약 확정</strong>}
 <div className="auContact">
 {asked?<span>센터 확인 중</span>:pending&&!booking?<Cancel id={target}/>:<details><summary>{label} 취소 요청</summary>
 <form action={requestCancel.bind(null,booking?'appointment':'application',target)}><small>센터 확인 후 취소가 확정됩니다. 결제한 경우 환불 기준이 적용됩니다.</small><button type="submit">취소 요청 보내기</button></form></details>}
 <a href={kakaoChat} target="_blank" rel="noreferrer">상담자 연락 ↗</a></div>
 </section>
}
