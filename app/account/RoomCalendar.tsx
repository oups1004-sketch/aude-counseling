'use client'
import {kakaoChat} from '../office-contact'
import Link from 'next/link'
import {ArrowRight,CalendarDays,ChevronLeft,ChevronRight,Clock3,MessagesSquare,Video} from 'lucide-react'
import {useState} from 'react'
import {useSearchParams} from 'next/navigation'
type Row={paymentPending?:boolean;id:string;kind:string;start:string;duration:number;link?:string;status:string;sessionNo?:number}
const weekdays='일월화수목금토'.split('')
const day=(ms:number)=>new Date(ms).toISOString().slice(0,10)
const local=(r:Row)=>Date.parse(r.start)+32400000
const dayOf=(r:Row)=>day(local(r))
const clock=(ms:number)=>new Date(ms).toISOString().slice(11,16)
const stamp=(d:string)=>Number(d.slice(5,7))+'월 '+Number(d.slice(8))+'일 '+weekdays[new Date(d).getUTCDay()]+'요일'
const href=(d:string)=>'/account?view=schedule&day='+d
const category=(r:Row)=>/해석|검사/.test(r.kind)?'심리검사':'개인상담'
const title=(r:Row)=>r.kind+(category(r)==='개인상담'&&r.sessionNo?' · '+r.sessionNo+'회기':'')
const hour=(r:Row)=>clock(local(r))+' – '+clock(local(r)+r.duration*60000)
export function calendarDays(cursor:string){
 const first=Date.parse(cursor.slice(0,7)+'-01')
 const offset=new Date(first).getUTCDay()
 const last=new Date(first);last.setUTCMonth(last.getUTCMonth()+1,0)
 return Array.from({length:last.getUTCDate()+offset},(_,i)=>i<offset?'':day(first+(i-offset)*86400000))
}
function Facts({r,mini=false}:{r:Row;mini?:boolean}){
 const meet=r.status==='예약'&&!r.paymentPending&&r.link?.startsWith('https://meet.google.com/')
 return <div className="arFacts">
 <div><Clock3/>{hour(r)}{!mini&&<small>{r.status==='예약'&&r.paymentPending?'결제 대기':r.status}</small>}</div>
 <div><MessagesSquare/>{title(r)}</div>
 {!mini&&<><div>상담자 이성민{meet?' · 비대면':''}</div>
 {meet?<a className="arMeet" href={r.link} target="_blank" rel="noreferrer"><Video/>Google Meet 입장 <ArrowRight/></a>:r.status==='예약'?r.paymentPending?<Link href="/account?view=payments">결제 안내 보기 ↗</Link>:<small>등록된 입장 링크가 없어요.</small>:null}</>}
 </div>
}
export default function RoomCalendar({today,rows,mini=false,requested=false}:{today:string;rows:Row[];mini?:boolean;requested?:boolean}){
 const next=rows.find(r=>r.status==='예약')
 const query=useSearchParams().get('day')||''
 const initial=!mini&&/^20\d\d-\d\d-\d\d$/.test(query)&&Number.isFinite(Date.parse(query))&&day(Date.parse(query))===query?query:''
 const [selected,pick]=useState(''),[filter,setFilter]=useState('전체')
 const cursor=selected||initial||(next?dayOf(next):today)
 const month=mini&&!selected?today.slice(0,7):cursor.slice(0,7)
 const dates=calendarDays(month)
 const onDay=mini&&!selected?(next?[next]:[]):rows.filter(r=>dayOf(r)===cursor)
 function shift(n:number){
  const d=new Date(month+'-01')
  d.setUTCMonth(d.getUTCMonth()+n)
  const prefix=day(d.getTime()).slice(0,7)
  const same=rows.filter(r=>dayOf(r).startsWith(prefix))
  const match=same.find(r=>r.status==='예약')||same[0]
  pick(match?dayOf(match):day(d.getTime()))
 }
 const complete=rows.filter(r=>r.status==='완료')
 const history=mini?[]:rows.filter(r=>filter==='전체'||category(r)===filter).reverse()
 return <>
 {!mini&&<div className="arTotals">{[['누적 개인상담',complete.filter(r=>category(r)==='개인상담').length+'회기'],['심리검사',complete.filter(r=>category(r)==='심리검사').length+'건'],['예정 일정',rows.filter(r=>r.status==='예약').length+'건']].map(([label,value])=><div key={label}>{label}<strong>{value}</strong></div>)}</div>}
 <section className={'arBlock arCal'+(mini?' arMini':'')}>
 <div>
 <div className="arCalTop"><button type="button" aria-label="이전 달" onClick={()=>shift(-1)}><ChevronLeft size={17}/></button>
 <button type="button" title="오늘로 이동" onClick={()=>pick(today)}><strong>{Number(month.slice(0,4))}년 {Number(month.slice(5))}월</strong></button>
 <button type="button" aria-label="다음 달" onClick={()=>shift(1)}><ChevronRight size={17}/></button></div>
 <div className="arDays">{weekdays.map(w=><small key={w}>{w}</small>)}
 {dates.map((d,i)=>{
 if(!d)return <span key={i}/>
 const matches=rows.filter(r=>dayOf(r)===d)
 const label=stamp(d)+(matches.length?' 일정 '+matches.length+'건':'')
 const marks=Array.from(new Set(matches.map(r=>r.status==='예약'?category(r):'지난 일정')))
 return <button type="button" key={d} aria-pressed={cursor===d} aria-label={label} onClick={()=>pick(d)}><span data-selected={cursor===d} aria-current={today===d?'date':undefined}>{Number(d.slice(8))}<b>{marks.map(tag=><i key={tag} data-tag={tag}/>)}</b></span></button>
 })}</div>
 </div>
 <div className="arSelected" aria-live="polite"><h2>{mini&&!selected?'다가오는 일정':stamp(cursor)}</h2>
 <div key={cursor+selected} className="arReveal">
 {mini&&!selected&&next&&<strong><CalendarDays size={17}/>{stamp(cursor)}</strong>}
 {!onDay.length&&<p>{mini&&!selected?'예정된 일정이 없어요.':'이날은 등록된 일정이 없어요.'}</p>}
 {onDay.map(r=><Facts key={r.id} r={r} mini={mini}/>)}
 {!onDay.length&&mini&&requested&&<a href={kakaoChat} target="_blank" rel="noopener noreferrer">카카오톡으로 일정 조율하기 ↗</a>}
 {mini?<Link className="arSee" href={href(cursor)}>내 일정 보기 <ArrowRight size={17}/></Link>:<small>한국 시간 기준</small>}
 </div></div>
 </section>
 {!mini&&<section className="arLedger"><h2>전체 일정 내역</h2>
 <div>{['전체','개인상담','심리검사'].map(t=><button key={t} type="button" aria-pressed={filter===t} onClick={()=>setFilter(t)}>{t}</button>)}</div>
 {!history.length&&<p>등록된 일정이 없어요.</p>}
 {history.map(r=><details key={r.id}><summary><time>{dayOf(r).replaceAll('-','.')}</time><strong>{title(r)}</strong><small data-status={r.status}>{r.status==='예약'&&r.paymentPending?'결제 대기':r.status}</small><ChevronRight size={14}/></summary><Facts r={r}/></details>)}
 </section>}
 </>
}

