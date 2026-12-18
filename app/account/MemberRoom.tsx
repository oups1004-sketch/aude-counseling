import Link from 'next/link'
import {CalendarDays,House,MessagesSquare,UserRound,ArrowUpRight,ChevronRight,FileText,WalletCards,ClipboardList} from 'lucide-react'
import {randomUUID} from 'node:crypto'
import {supabaseAdminRequest} from '../lib/supabase'
import {trustedOperation} from '../lib/operations'
import {chargeTotals,chargeStatus,type OperationRow} from '../lib/operations-model'
import {linked,defaults} from '../forms/model'
import {listPackets} from '../forms/server'
import Preference from '../forms/Preference'
import Room from '../room/Room'
import {items,save} from './desk-data'
import {submitAccount} from './actions'
import {contactEmail} from '../office-contact'
import ServicePicker from './ServicePicker'
import './member-room.css'

type Member={id:string;name:string;phone:string;email?:string;delivery_email?:string;linked_case?:string;gender?:string;birth_date?:string;region?:string}
type Entry={id:string;kind:string;sent_at:string;body:string;details?:{start?:string;link?:string;category?:string}}
type EventRow={id:string;kind:string;start:string;duration:number;link?:string;status:string}
const tabs=[['home','홈',House],['schedule','내 일정',CalendarDays],['chat','1:1 대화',MessagesSquare]] as const
const profile=[['profile','내 정보'],['requests','신청 내역'],['papers','동의서·전자서명'],['payments','결제 내역'],['settings','알림·계정 설정']] as const
const href=(v:string)=>v==='home'?'/account':'/account?view='+v
const date=(s:string)=>new Date(s).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'short',year:'numeric'})
const time=(s:string)=>new Date(s).toLocaleTimeString('ko-KR',{timeZone:'Asia/Seoul',hour:'numeric',minute:'2-digit'})
const won=(n:number)=>n.toLocaleString('ko-KR')+'원'
function Appointment({row}:{row:EventRow}){
 return <div className="arAppointment"><div><small>{row.kind} · {row.status}</small>
 <h3>{date(row.start)}</h3><p>{time(row.start)} · {row.duration}분</p></div>
 {row.status==='예약'&&row.link?.startsWith('https://meet.google.com/')&&<a className="arMeet" href={row.link} target="_blank" rel="noreferrer">화상상담 입장 <ArrowUpRight size={16}/></a>}</div>
}
export default async function MemberRoom({member:m,view,intent,saved,error}:{member:Member;view?:string;intent?:string;saved?:string;error?:string}){
 const id=m.id,caseId=m.linked_case
 const screen=[...tabs,...profile].some(t=>t[0]===view)||view==='apply'&&intent?view!:'home'
 const home=screen==='home',apply=screen==='apply'
 const needBookings=home||screen==='schedule'
 const needOps=needBookings||screen==='payments'
 const kinds=needBookings?'request,booking':screen==='papers'?'file':'request'
 const read=async(path:string)=>(await supabaseAdminRequest('/rest/v1/'+path)).json()
 const [rows,ops,packets]:[Entry[],OperationRow[],Awaited<ReturnType<typeof listPackets>>]=await Promise.all([
   needBookings||['chat','papers','requests'].includes(screen)?read('member_preview_items?select=id,kind,sent_at,body'+(needBookings||screen==='papers'?',start:details->>start,link:details->>link,category:details->>category':'')+'&kind=in.('+kinds+')&order=sent_at.desc&client_id=eq.'+id+(screen==='chat'?'&limit=1':'' )).then(list=>list.map((r:Entry&{start?:string;link?:string;category?:string})=>({...r,details:{start:r.start,link:r.link,category:r.category}}))):[],
   needOps&&caseId?read('counseling_requests?select=id,data,created_at&data->>type=in.(aude-appointment,aude-charge)&data->>clientId=eq.'+caseId).then(list=>list.filter(trustedOperation)):[],
   home||screen==='papers'?listPackets(id):[]
 ])
 const requests=rows.filter(r=>r.kind==='request')
 const appointments=ops.filter(r=>r.data.type==='aude-appointment')
 const now=Date.now()
 const events:EventRow[]=appointments.length?appointments.filter(({data:d})=>!d.archived&&d.startAt&&['예약','완료','불참','취소'].includes(d.status||'')).map(({id,data:d})=>({id,kind:d.kind||'상담',start:d.startAt!,duration:d.duration||60,link:d.meet,status:d.status!})):rows.filter(r=>r.kind==='booking'&&r.details?.start).map(r=>({id:r.id,kind:r.body,start:r.details!.start!,duration:60,status:'예약',link:r.details?.link}))
 const upcoming=events.filter(e=>e.status==='예약'&&Date.parse(e.start)+e.duration*60000>now).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start))
 const past=events.filter(e=>!upcoming.includes(e)).sort((a,b)=>Date.parse(b.start)-Date.parse(a.start))
 const charges=ops.filter(({data:d})=>d.type==='aude-charge'&&!d.archived&&!!d.amount).sort((a,b)=>b.created_at.localeCompare(a.created_at))
 const due=charges.reduce((sum,r)=>sum+chargeTotals(r.data).due,0)
 const unsigned=packets.filter(p=>!p.signed_at).length
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'})
 const birth=m.birth_date
 const age=birth?Number(today.slice(0,4))-Number(birth.slice(0,4))-Number(today.slice(5)<birth.slice(5)):0
 const info=[m.name,m.phone,birth&&birth+' (만 '+age+'세)',m.gender,m.region].filter(Boolean).join(' · ')
 const title=profile.find(p=>p[0]===screen)?.[1]
 const choices=<div className="arChoices">{([['counseling','개인상담',MessagesSquare],['assessment','심리검사',ClipboardList]] as const).map(([type,label,Icon])=>
  <Link prefetch={false} key={type} data-chosen={intent===type} href={'/account?view=apply&apply='+type}><Icon size={22}/><span>{label} 신청</span><ArrowUpRight size={18}/></Link>)}</div>
 return <div className="memberDesk arDesk">
 <div className="arTop"><Link href="/account" className="arBrand">AUDE <span>Room</span></Link>
 <nav aria-label="내 상담실">{tabs.map(([v,label,Icon])=><Link key={v} href={href(v)} prefetch={false} aria-current={screen===v?'page':undefined}><Icon size={19}/>{label}</Link>)}</nav>
 <details className="arProfile" key={screen}><summary aria-label="내 정보와 설정"><UserRound size={21}/></summary><div>{profile.map(([v,label])=><Link prefetch={false} key={v} href={href(v)}>{label}</Link>)}
 <form action={submitAccount}><button name="action" value="logout">로그아웃</button></form></div></details></div>
 {error&&<p role="alert">{error==='changed'?'양식이 변경됐어요. 새 신청서를 열어 주세요.':'저장하지 못했어요. 입력 내용을 확인해 주세요.'}</p>}
 {saved&&<p role="status">{saved==='request'?'신청서를 접수했어요. 1:1 대화에서 일정을 조율해 주세요.':'저장했어요.'}</p>}
 {home&&<>
 <div className="arHero"><div><h1>{m.name}님, {requests.length||upcoming.length?'안녕하세요.':'반가워요.'}</h1>
 {upcoming.length?<><small>다음 일정</small><Appointment row={upcoming[0]}/></>:requests.length?<><p>{past.length?"현재 예정된 일정이 없어요.":"상담자와 일정을 조율해 보세요."}</p><Link href={href('chat')}>1:1 대화 열기 <ChevronRight size={16}/></Link></>:<p>이곳은 {m.name}님을 위한 상담 공간이에요.</p>}</div></div>
 {(unsigned>0||due>0)&&<div className="arBlock"><h2>확인이 필요해요</h2>
 {unsigned>0&&<Link className="arLine" href={href('papers')}><FileText size={19}/>작성할 서류 {unsigned}건<ChevronRight size={17}/></Link>}
 {due>0&&<Link className="arLine" href={href('payments')}><WalletCards size={19}/>결제 예정 {won(due)}<ChevronRight size={17}/></Link>}</div>}
 <div className="arBlock"><h2>{requests.length||upcoming.length?'새로 신청하기':'어떤 도움이 필요하세요?'}</h2>{choices}</div>
 <div className="arFoot">{requests.length>0&&<Link href={href('requests')}>신청 내역</Link>}<Link href={href('papers')}>동의서·전자서명</Link><a href={'mailto:'+contactEmail}>이메일 문의</a></div>
 </>}
 {screen==='schedule'&&<><h1>내 일정</h1><div className="arBlock"><h2>예정된 일정 · 한국 시간</h2>{upcoming.map(row=><Appointment key={row.id} row={row}/>)}{!upcoming.length&&<p>아직 예약된 일정이 없어요.</p>}</div>
 {!!past.length&&<div className="arBlock"><h2>지난 일정 · 취소 내역</h2>{past.map(row=><Appointment key={row.id} row={{...row,status:row.status==='예약'?'지난 일정':row.status,link:undefined}}/>)}</div>}</>}
 {screen==='chat'&&(requests.length?<div id="conversation"><Room key={id} memberId={id}/></div>:<div className="arBlock"><h1>1:1 대화</h1><p>신청서가 접수되면 상담자와 대화를 시작할 수 있어요.</p>{choices}<a href={'mailto:'+contactEmail}>신청 전 문의하기</a></div>)}
 {apply&&<div className="application arBlock"><Link href="/account">← 홈</Link><h1>{intent==='assessment'?'심리검사':'개인상담'} 신청</h1>
 <form key={intent} action={save.bind(null,id,false,randomUUID())}><input type="hidden" name="kind" value="request"/>
 {birth?<input type="hidden" name="age" value={age>=50?'50대 이상':Math.floor(age/10)+'0대'}/>:<label>연령대<select name="age" required defaultValue=""><option disabled value="">선택</option>{['10대','20대','30대','40대','50대 이상'].map(a=><option key={a}>{a}</option>)}</select></label>}
 <div className="applyProfile">{info}</div><ServicePicker key={intent} email={m.delivery_email||m.email||''} intent={intent} forms={defaults.filter(d=>linked.includes(d.key))}/></form></div>}
 {title&&<div className="arBlock"><h1>{title}</h1>
 {screen==='profile'&&<><p>{info}</p><p>가입 시 수신 이메일　{m.delivery_email||m.email||'미등록'}</p><p>결과지를 받을 이메일은 신청할 때 확인하고 변경할 수 있어요.</p></>}
 {screen==='requests'&&(requests.length?requests.map(r=><a className="arLine" key={r.id} href={'/forms?app=1&id='+r.id+'&member='+id}>{r.body}<small>{date(r.sent_at)}</small><ChevronRight size={17}/></a>):<p>아직 신청 내역이 없어요.</p>)}
 {screen==='papers'&&<>{!packets.length&&<p>작성할 서류가 없어요.</p>}{packets.map(p=><a className="arLine" key={p.id} href={'/forms?id='+p.id+'&member='+id}>{p.titles}<small>{p.signed_at?'작성 완료':'작성 대기'}</small><ChevronRight size={17}/></a>)}
 <Link className="arLine" href={href('requests')}>신청서와 동의 내역 보기<ChevronRight size={17}/></Link>
 {rows.filter(r=>r.kind==='file'&&!['학생 인증 완료','재학증명서'].includes(r.details?.category||'')).map(r=><a className="arLine" key={r.id} href={'/account/file?member='+id+'&file='+r.id}>{r.body}<ChevronRight size={17}/></a>)}</>}
 {screen==='payments'&&<>{!charges.length&&<p>결제 내역이 없어요.</p>}{charges.map(({id,data:d})=><div className="arLine" key={id}><span>{d.title}<br/><small>{d.date} · {chargeStatus(d)}</small></span><strong>{won(d.amount||0)}</strong></div>)}{due>0&&<Link href={href('chat')}>결제 방법 문의하기 →</Link>}</>}
 {screen==='settings'&&<><Preference id={id} office={false}/><div className="accountEnd"><form action={submitAccount}><button name="action" value="logout">로그아웃</button></form>
 <details><summary>회원 탈퇴</summary><form action={submitAccount}><p>탈퇴하면 내 상담실을 이용할 수 없습니다. 상담·거래 기록 중 보관이 필요한 정보는 별도 검토 후 파기됩니다.</p><label><input type="checkbox" name="confirmWithdrawal" required/> 탈퇴에 동의합니다. (필수)</label><button name="action" value="withdraw">탈퇴하기</button></form></details></div></>}
 </div>}
 </div>
}
