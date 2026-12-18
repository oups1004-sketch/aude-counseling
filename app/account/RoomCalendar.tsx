'use client'
import Link from 'next/link'
import {ChevronLeft,ChevronRight,ArrowUpRight} from 'lucide-react'
import {useState} from 'react'
import {useSearchParams} from 'next/navigation'
type Row={id:string;kind:string;start:string;duration:number;link?:string;status:string}
const weekdays='일월화수목금토'.split('')
const day=(ms:number)=>new Date(ms).toISOString().slice(0,10)
const dayOf=(r:Row)=>day(Date.parse(r.start)+32400000)
const time=(r:Row)=>new Date(Date.parse(r.start)+32400000).toISOString().slice(11,16)
const stamp=(d:string)=>Number(d.slice(5,7))+'월 '+Number(d.slice(8))+'일 ('+weekdays[new Date(d).getUTCDay()]+')'
const href=(d:string)=>'/account?view=schedule&day='+d
export function calendarDays(cursor:string,mini:boolean){
 const first=Date.parse(mini?cursor:cursor.slice(0,7)+'-01')
 const offset=new Date(first).getUTCDay()
 const last=new Date(first);last.setUTCMonth(last.getUTCMonth()+1,0)
 return Array.from({length:mini?7:last.getUTCDate()+offset},(_,i)=>!mini&&i<offset?'':day(first+(i-offset)*86400000))
}
export default function RoomCalendar({today,rows,mini=false,requested=false}:{today:string;rows:Row[];mini?:boolean;requested?:boolean}){
 const next=rows.find(r=>r.status==='예약')
 const query=useSearchParams().get('day')||''
 const initial=/^20\d\d-\d\d-\d\d$/.test(query)&&Number.isFinite(Date.parse(query))&&day(Date.parse(query))===query?query:''
 const [selected,pick]=useState('')
 const cursor=mini?today:selected||initial||(next?dayOf(next):today)
 const dates=calendarDays(cursor,mini)
 const onDay=rows.filter(r=>dayOf(r)===cursor)
 const month=cursor.slice(0,7)
 function shift(n:number){
  const d=new Date(month+'-01')
  d.setUTCMonth(d.getUTCMonth()+n)
  const prefix=day(d.getTime()).slice(0,7)
  const match=rows.find(r=>dayOf(r).startsWith(prefix))
  pick(match?dayOf(match):day(d.getTime()))
 }
 return <section className="arBlock arCal">
 <div className="arCalTop"><h2>{mini?'이번 주':Number(month.slice(0,4))+'년 '+Number(month.slice(5))+'월'}</h2>
 {mini?<Link href="/account?view=schedule">내 일정 <ChevronRight size={16}/></Link>:<div><button type="button" onClick={()=>pick(today)}>오늘</button><button aria-label="이전 달" onClick={()=>shift(-1)}><ChevronLeft size={17}/></button><button aria-label="다음 달" onClick={()=>shift(1)}><ChevronRight size={17}/></button></div>}</div>
 <div className="arDays">{weekdays.map(w=><small key={w}>{w}</small>)}
 {dates.map((d,i)=>{
 if(!d)return <span key={i}/>
 const matches=rows.filter(r=>dayOf(r)===d)
 const label=stamp(d)+(matches.length?' 일정 '+matches.length+'건':'')
 const content=<span data-selected={cursor===d} aria-current={today===d?'date':undefined}>{Number(d.slice(8))}{!!matches.length&&<i data-booked={matches.some(r=>r.status==='예약')}/>}</span>
 return mini?<Link key={d} aria-label={label} href={href(d)}>{content}</Link>:<button type="button" key={d} aria-pressed={cursor===d} aria-label={label} onClick={()=>pick(d)}>{content}</button>
 })}</div>
 {mini?next?<Link className="arCalLine" href={href(dayOf(next))}><strong>다음 일정</strong><span>{stamp(dayOf(next))}　{time(next)} · {next.kind}</span><ChevronRight size={16}/></Link>:<div className="arCalLine"><span>예정된 일정이 없어요.</span>{requested&&<Link href="/account?view=chat">일정 조율하기 →</Link>}</div>:
 <div className="arSelected" aria-live="polite"><strong>{stamp(cursor)}</strong> <small>한국 시간</small>
 {!onDay.length&&<p>이날은 등록된 일정이 없어요.</p>}
 {onDay.map(r=><div className="arAppointment" key={r.id}><div><h3>{time(r)} · {r.kind}</h3><p>{r.duration}분 · {r.status}</p></div>
 {r.status==='예약'&&r.link?.startsWith('https://meet.google.com/')&&<a className="arMeet" href={r.link} target="_blank" rel="noreferrer">화상상담 입장 <ArrowUpRight size={16}/></a>}</div>)}</div>}
 </section>
}
