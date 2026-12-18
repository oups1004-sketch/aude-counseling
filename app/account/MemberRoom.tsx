import {Suspense} from 'react'
import RoomWelcome from './RoomWelcome'
import RoomCalendar from './RoomCalendar'
import Link from 'next/link'
import {Mail,MessageCircle,CalendarDays,House,MessagesSquare,UserRound,ArrowUpRight,ChevronRight,FileText,WalletCards,ClipboardList} from 'lucide-react'
import {randomUUID} from 'node:crypto'
import {supabaseAdminRequest} from '../lib/supabase'
import {trustedOperation} from '../lib/operations'
import {chargeTotals,chargeStatus,type OperationRow} from '../lib/operations-model'
import {linked,defaults} from '../forms/model'
import {listPackets} from '../forms/server'
import {Exit,Profile} from './RoomControls'
import {channels} from './phone'
import Room from '../room/Room'
import {items,save} from './desk-data'
import {submitAccount} from './actions'
import {contactEmail} from '../office-contact'
import ServicePicker from './ServicePicker'
import './member-room.css'

type Member={id:string;name:string;phone:string;email?:string;delivery_email?:string;linked_case?:string;gender?:string;birth_date?:string;region?:string}
type Entry={id:string;kind:string;sent_at:string;body:string;details?:{start?:string;link?:string;category?:string}}
type EventRow={id:string;kind:string;start:string;duration:number;link?:string;status:string}
const tabs=[['home','홈',House],['schedule','내 일정',CalendarDays],['chat','1:1 대화',MessagesSquare],['profile','마이페이지',UserRound]] as const
const profile=[['profile','마이페이지'],['requests','신청 내역'],['papers','동의서·전자서명'],['payments','결제 내역']] as const
const href=(v:string)=>v==='home'?'/account':'/account?view='+v
const date=(s:string)=>new Date(s).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'short',year:'numeric'})
const time=(s:string)=>new Date(s).toLocaleTimeString('ko-KR',{timeZone:'Asia/Seoul',hour:'numeric',minute:'2-digit'})
const won=(n:number)=>n.toLocaleString('ko-KR')+'원'
function Appointment({row}:{row:EventRow}){
 return <div className="arAppointment"><div><small>{row.kind} · {row.status}</small>
 <h3>{date(row.start)}</h3><p>{time(row.start)} · {row.duration}분</p></div>
 {row.status==='예약'&&row.link?.startsWith('https://meet.google.com/')&&<a className="arMeet" href={row.link} target="_blank" rel="noreferrer">화상상담 입장 <ArrowUpRight size={16}/></a>}</div>
}
type RoomProps={member:Member;view?:string;intent?:string;saved?:string;error?:string}
export default function MemberRoom(props:RoomProps){
 const {member:m,view,intent,error,saved}=props
 const screen=[...tabs,...profile].some(t=>t[0]===view)||view==='apply'&&intent?view!:'home'
 const title=profile.find(p=>p[0]===screen)?.[1]
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'})
 return <div className="memberDesk arDesk">
 <div className="arTop"><Link href="/account" className="arBrand">AUDE <span>Room</span></Link>
 <nav aria-label="내 상담실">{tabs.map(([v,label,Icon])=><Link key={v} href={href(v)} prefetch={false} aria-current={screen===v||v==='profile'&&title?'page':undefined}><Icon size={19}/>{label}</Link>)}</nav>
 </div>
 {error&&<p role="alert">{error==='password'?'현재 비밀번호를 확인해 주세요.':error==='region'?'지역을 변경하려면 수집에 동의해 주세요.':error==='code'?'새 번호 인증을 다시 진행해 주세요.':error==='changed'?'양식이 변경됐어요. 새 신청서를 열어 주세요.':'저장하지 못했어요. 입력 내용을 확인해 주세요.'}</p>}
 {saved&&<p role="status">{saved==='request'?'신청서를 접수했어요. 1:1 대화에서 일정을 조율해 주세요.':'저장했어요.'}</p>}
 {screen==='home'&&<RoomWelcome name={m.name} today={today}/>}
 <Suspense key={screen} fallback={<div className="arBlock" role="status" aria-busy="true">{screen==='home'||screen==='schedule'?'일정을 불러오고 있어요…':'불러오는 중…'}</div>}>
  <RoomBody {...props} screen={screen}/>
 </Suspense>
 </div>
}
async function RoomBody({member:m,intent,error,saved,screen}:RoomProps&{screen:string}){
 const id=m.id,caseId=m.linked_case
 const home=screen==='home',apply=screen==='apply'
 const needBookings=home||screen==='schedule'
 const needOps=needBookings||screen==='payments'
 const kinds=needBookings?'request,booking':screen==='papers'?'file':'request'
 const read=async(path:string)=>(await supabaseAdminRequest('/rest/v1/'+path)).json()
 const [rows,ops,packets]:[Entry[],OperationRow[],Awaited<ReturnType<typeof listPackets>>]=await Promise.all([
   needBookings||['chat','papers','requests'].includes(screen)?read('member_preview_items?select=id,kind,sent_at,body'+(needBookings||screen==='papers'?',start:details->>start,link:details->>link,category:details->>category':'')+'&kind=in.('+kinds+')&order=sent_at.desc&client_id=eq.'+id+(screen==='chat'?'&limit=1':'' )).then(list=>list.map((r:Entry&{start?:string;link?:string;category?:string})=>({...r,details:{start:r.start,link:r.link,category:r.category}}))):[],
   needOps&&caseId?read('counseling_requests?select=id,data,created_at&data->>type=in.(aude-appointment,aude-charge)&data->>clientId=eq.'+caseId).then(list=>list.filter(trustedOperation)):[],
   home?read('aude_form_packets?select=id&cancelled_at=is.null&signed_at=is.null&client_id=eq.'+id):screen==='papers'?listPackets(id):[]
 ])
 const requests=rows.filter(r=>r.kind==='request')
 const appointments=ops.filter(r=>r.data.type==='aude-appointment')
 const now=Date.now()
 const events:EventRow[]=appointments.length?appointments.filter(({data:d})=>!d.archived&&d.startAt&&['예약','완료','불참','취소'].includes(d.status||'')).map(({id,data:d})=>({id,kind:d.kind||'상담',start:d.startAt!,duration:d.duration||60,link:d.meet,status:d.status!})):rows.filter(r=>r.kind==='booking'&&r.details?.start).map(r=>({id:r.id,kind:r.body,start:r.details!.start!,duration:60,status:'예약',link:r.details?.link}))
 const upcoming=events.filter(e=>e.status==='예약'&&Date.parse(e.start)+e.duration*60000>now).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start))
 const past=events.filter(e=>!upcoming.includes(e)).sort((a,b)=>Date.parse(b.start)-Date.parse(a.start))
 const calendarRows=[...upcoming,...past.map(r=>({...r,status:r.status==='예약'?'지난 일정':r.status,link:undefined}))].filter(r=>Number.isFinite(Date.parse(r.start))).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start))
 const charges=ops.filter(({data:d})=>d.type==='aude-charge'&&!d.archived&&!!d.amount).sort((a,b)=>b.created_at.localeCompare(a.created_at))
 const due=charges.reduce((sum,r)=>sum+chargeTotals(r.data).due,0)
 const unsigned=packets.filter(p=>!p.signed_at).length
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'})
 const birth=m.birth_date
 const age=birth?Number(today.slice(0,4))-Number(birth.slice(0,4))-Number(today.slice(5)<birth.slice(5)):0
 const title=profile.find(p=>p[0]===screen)?.[1]
 const choices=<div className="arChoices">{([['counseling','개인상담',MessagesSquare],['assessment','심리검사',ClipboardList]] as const).map(([type,label,Icon])=>
  <Link prefetch={false} key={type} data-chosen={intent===type} href={'/account?view=apply&apply='+type}><Icon size={22}/><span>{label} 신청</span><ArrowUpRight size={18}/></Link>)}</div>
 return <>
 {home&&<>
 <RoomCalendar mini today={today} requested={!!requests.length} rows={calendarRows.map(({id,kind,start,status,duration})=>({id,kind,start,status,duration}))}/>
 {(unsigned>0||due>0)&&<div className="arBlock"><h2>확인이 필요해요</h2>
 {unsigned>0&&<Link className="arLine" href={href('papers')}><FileText size={19}/>작성할 서류 {unsigned}건<ChevronRight size={17}/></Link>}
 {due>0&&<Link className="arLine" href={href('payments')}><WalletCards size={19}/>결제 예정 {won(due)}<ChevronRight size={17}/></Link>}</div>}
 <div className="arBlock"><h2>{requests.length||upcoming.length?'새로 신청하기':'어떤 도움이 필요하세요?'}</h2>{choices}</div>
 <div className="arFoot"><div className="arHelp"><a href={'mailto:'+contactEmail}><span><Mail size={18} aria-hidden="true"/></span>이메일 문의</a><a target="_blank" rel="noreferrer" href="https://pf.kakao.com/_leZDX/chat"><span><MessageCircle size={18} fill="currentColor" aria-hidden="true"/></span>카카오톡 문의</a></div><Exit/></div>
 </>}
 {screen==='schedule'&&<><h1>내 일정</h1><RoomCalendar today={today} rows={calendarRows}/><div className="arBlock"><h2>전체 예정 일정 · 한국 시간</h2>{upcoming.map(row=><Appointment key={row.id} row={row}/>)}{!upcoming.length&&<p>아직 예약된 일정이 없어요.</p>}</div>
 {!!past.length&&<div className="arBlock"><h2>지난 일정 · 취소 내역</h2>{past.map(row=><Appointment key={row.id} row={{...row,status:row.status==='예약'?'지난 일정':row.status,link:undefined}}/>)}</div>}</>}
 {screen==='chat'&&(requests.length?<div id="conversation"><Room key={id} memberId={id}/></div>:<div className="arBlock"><h1>1:1 대화</h1><p>신청서가 접수되면 상담자와 대화를 시작할 수 있어요.</p>{choices}<a href={'mailto:'+contactEmail}>신청 전 문의하기</a></div>)}
 {apply&&<div className="application arBlock">
 <form key={intent} action={save.bind(null,id,false,randomUUID())}><input type="hidden" name="kind" value="request"/>
 {birth?<input type="hidden" name="age" value={age>=50?'50대 이상':Math.floor(age/10)+'0대'}/>:<label>연령대<select name="age" required defaultValue=""><option disabled value="">선택</option>{['10대','20대','30대','40대','50대 이상'].map(a=><option key={a}>{a}</option>)}</select></label>}
 <ServicePicker key={intent} email={m.delivery_email||m.email||''} intent={intent} forms={defaults.filter(d=>linked.includes(d.key))}/></form></div>}
 {title&&<div className="arBlock"><h1>{title}</h1>
 {screen==='profile'&&<><Profile key={saved||error||id} m={{name:m.name,gender:m.gender,birth_date:birth,region:m.region,phone:m.phone,email:m.email,delivery_email:m.delivery_email}} channel={channels.sms?'sms':channels.kakao?'kakao':null}/>
 {profile.slice(1).map(([v,label])=><Link key={v} className="arLine" href={href(v)}>{label}<ChevronRight size={17}/></Link>)}</>}
 {screen!=='profile'&&<Link href={href('profile')}>← 마이페이지</Link>}
 {screen==='requests'&&(requests.length?requests.map(r=><a className="arLine" key={r.id} href={'/forms?app=1&id='+r.id+'&member='+id}>{r.body}<small>{date(r.sent_at)}</small><ChevronRight size={17}/></a>):<p>아직 신청 내역이 없어요.</p>)}
 {screen==='papers'&&<>{!packets.length&&<p>작성할 서류가 없어요.</p>}{packets.map(p=><a className="arLine" key={p.id} href={'/forms?id='+p.id+'&member='+id}>{p.titles}<small>{p.signed_at?'작성 완료':'작성 대기'}</small><ChevronRight size={17}/></a>)}
 <Link className="arLine" href={href('requests')}>신청서와 동의 내역 보기<ChevronRight size={17}/></Link>
 {rows.filter(r=>r.kind==='file'&&!['학생 인증 완료','재학증명서'].includes(r.details?.category||'')).map(r=><a className="arLine" key={r.id} href={'/account/file?member='+id+'&file='+r.id}>{r.body}<ChevronRight size={17}/></a>)}</>}
 {screen==='payments'&&<>{!charges.length&&<p>결제 내역이 없어요.</p>}{charges.map(({id,data:d})=><div className="arLine" key={id}><span>{d.title}<br/><small>{d.date} · {chargeStatus(d)}</small></span><strong>{won(d.amount||0)}</strong></div>)}{due>0&&<Link href={href('chat')}>결제 방법 문의하기 →</Link>}</>}
 </div>}
 </>
}
