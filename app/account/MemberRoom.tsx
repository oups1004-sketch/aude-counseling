import History,{Cancel} from './History'
import {sessions,payment,stamp} from './session-history'
import {getApplicationStatus} from '../lib/counseling-status'
import {notice,unavailable} from '../intake'
const intakeForRequest=cache(()=>getApplicationStatus().catch(()=>unavailable))
import {Suspense,cache} from 'react'
import RoomWelcome from './RoomWelcome'
import RoomTabs,{Panel,SharedCalendar} from './RoomTabs'
import Link from 'next/link'
import {ChevronLeft,FileSignature,Mail,MessageCircle,CalendarDays,House,MessagesSquare,UserRound,ArrowUpRight,ChevronRight,FileText,WalletCards,ClipboardList} from 'lucide-react'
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
type EventRow={sessionNo?:number;id:string;kind:string;start:string;duration:number;link?:string;status:string}
const tabs=[['home','홈',House],['schedule','내 일정',CalendarDays],['chat','1:1 대화',MessagesSquare],['profile','마이페이지',UserRound]] as const
const profile=[['profile','마이페이지'],['requests','상담 내역'],['papers','서류함'],['payments','결제 내역']] as const
const href=(v:string)=>v==='home'?'/account':'/account?view='+v
const date=(s:string)=>new Date(s).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'short',year:'numeric'})
const won=(n:number)=>n.toLocaleString('ko-KR')+'원'
type RoomProps={member:Member;view?:string;intent?:string;saved?:string;error?:string}
async function Choices({intent}:{intent?:string}){
 const status=await intakeForRequest()
 if(!status.counselingOpen&&!status.assessmentOpen)return <div className="arBlock"><h2>{status===unavailable?'접수 상태 확인':'신규 신청 마감'}</h2><p>{notice(status,'both')}</p></div>
 return <div className="arChoices">{([['counseling','개인상담',MessagesSquare],['assessment','심리검사',ClipboardList]] as const).map(([type,label,Icon])=>
  !status[type==='counseling'?'counselingOpen':'assessmentOpen']?<div key={type} aria-disabled="true" style={{padding:20,borderRadius:18,background:'#efeee9',color:'#605e56',wordBreak:'keep-all',overflowWrap:'anywhere'}}><strong>{label} · 접수 마감</strong><p style={{fontSize:14,lineHeight:1.65}}>{notice(status,type)}</p></div>:<Link prefetch={false} key={type} data-chosen={intent===type} href={'/account?view=apply&apply='+type}><Icon size={22}/><span>{label} 신청<small>{type==='counseling'?'상담을 신청하고 일정을 조율해요.':'나를 더 깊이 이해하는 시간을 가져요.'}</small></span><ArrowUpRight size={18}/></Link>)}</div>
}
const read=async(path:string)=>(await supabaseAdminRequest('/rest/v1/'+path)).json()
// Only share data within one authenticated render. Never cache across members.
const previewEntries=cache(async(id:string):Promise<Entry[]>=>{
 const rows=await read('member_preview_items?select=id,kind,body,start:details->>start,link:details->>link&kind=in.(request,booking)&order=sent_at.desc&client_id=eq.'+id)
 return rows.map((r:Entry&{start?:string;link?:string})=>({...r,details:{start:r.start,link:r.link}}))
})
async function Conversation({id}:{id:string}){
 const requests=(await previewEntries(id)).filter(r=>r.kind==='request')
 const started=requests.length|| (await read('member_preview_items?select=id&kind=eq.chat&sender=eq.office&client_id=eq.'+id+'&limit=1')).length
 return  <>{started?<div id="conversation"><Room key={id} memberId={id}/></div>:<div className="arBlock"><h1>1:1 대화</h1><p>신청서가 접수되면 아우데 룸에서 상담자와 1:1 대화를 나눌 수 있어요.</p><Choices/><p>신청 전 궁금한 점이 있으시다면 카카오톡 채널로 편하게 문의해 주세요.</p><a className="arKakao" target="_blank" rel="noopener noreferrer" href="https://pf.kakao.com/_leZDX/chat"><MessageCircle size={19}/>카카오톡으로 문의하기<ArrowUpRight size={16}/></a></div>}</>
}
export default function MemberRoom(props:RoomProps){
 const {member:m,view,intent,error,saved}=props
 const screen=[...tabs,...profile].some(t=>t[0]===view)||view==='apply'&&intent?view!:'home'
 const shared=tabs.some(([v])=>screen===v)
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'})
 return <RoomTabs memberId={m.id} key={m.id} screen={screen}>
 <Panel view={screen}>
 {error&&<p role="alert">{error==='cancel'?'상태가 변경됐거나 취소를 처리하지 못했어요. 내역을 확인하고 다시 시도해 주세요.':error==='capacity'?'접수가 마감되어 신청서가 제출되지 않았어요.':error==='status'?'접수 상태를 확인하지 못해 제출되지 않았어요. 잠시 후 다시 시도해 주세요.':error==='password'?'현재 비밀번호를 확인해 주세요.':error==='region'?'거주지역을 확인해 주세요.':error==='code'?'새 번호 인증을 다시 진행해 주세요.':error==='changed'?'양식이 변경됐어요. 새 신청서를 열어 주세요.':'저장하지 못했어요. 입력 내용을 확인해 주세요.'}</p>}
 {saved&&<p role="status">{saved==='cancelled'?'신청을 취소했어요.':saved==='asked'?'1:1 대화로 취소를 요청했어요. 아직 취소가 확정되지 않았어요.':saved==='request'?'신청서를 접수했어요. 1:1 대화에서 일정을 조율해 주세요.':'저장했어요.'}</p>}
 </Panel>
 {shared&&<>
 <Panel view="home"><RoomWelcome name={m.name} today={today}/></Panel>
 <Panel view="schedule"><h1>내 일정</h1></Panel>
 <Panel view="chat"><Suspense fallback={<p role="status">대화를 불러오고 있어요…</p>}><Conversation id={m.id}/></Suspense></Panel>
 <Panel view="profile"><RoomBody {...props} screen="profile"/></Panel>
 </>}
 <Suspense fallback={<><Panel view="schedule"><p role="status">일정을 불러오고 있어요…</p></Panel><Panel view={shared?'home':screen}><div className="arBlock" role="status">불러오는 중…</div></Panel></>}>
  <RoomBody {...props} screen={shared?'home':screen}/>
 </Suspense>
 </RoomTabs>
}
async function RoomBody({member:m,intent,error,saved,screen}:RoomProps&{screen:string}){
 const id=m.id,caseId=m.linked_case
 const home=screen==='home',apply=screen==='apply'
 const needBookings=home
 const history=screen==='requests'
 const needOps=needBookings||screen==='payments'||history
 const kinds=screen==='papers'?'file':'request'

 const [rows,ops,packets]:[Entry[],OperationRow[],Awaited<ReturnType<typeof listPackets>>]=await Promise.all([
   home?previewEntries(id):screen==='papers'?read('member_preview_items?select=id,kind,sent_at,body'+(screen==='papers'?',start:details->>start,link:details->>link,category:details->>category':'')+'&kind=in.('+kinds+')&order=sent_at.desc&client_id=eq.'+id).then(list=>list.map((r:Entry&{start?:string;link?:string;category?:string})=>({...r,details:{start:r.start,link:r.link,category:r.category}}))):[],
   needOps&&caseId?read('counseling_requests?select=id,data,created_at&data->>type='+(home||history?'in.(aude-appointment,aude-charge)':'eq.aude-charge')+'&data->>clientId=eq.'+caseId).then(list=>list.filter(trustedOperation)):[],
   home?read('aude_form_packets?select=id&cancelled_at=is.null&signed_at=is.null&client_id=eq.'+id):screen==='papers'?listPackets(id):[]
 ])
 const requests=rows.filter(r=>r.kind==='request')
 const appointments=ops.filter(r=>r.data.type==='aude-appointment')
 const now=Date.now()
 const timeline=sessions(ops,now)
 const [applications,messages]:[{id:string;body:string;state:string;sent_at:string}[],{token:string}[]]=history?await Promise.all([
 read('aude_request_queue?select=id,body,state,sent_at&client_id=eq.'+id+'&order=sent_at.desc'),
 read('member_preview_items?select=token:details->>cancelBooking&kind=eq.chat&sender=eq.client&details->>cancelBooking=not.is.null&client_id=eq.'+id)
 ]):[[],[]]
 const events:EventRow[]=appointments.length?appointments.filter(({data:d})=>!d.archived&&d.startAt&&['예약','완료','불참','취소'].includes(d.status||'')).map(({id,data:d})=>({id,kind:d.kind||'상담',start:d.startAt!,duration:d.duration||60,sessionNo:timeline.numbers.get(id),link:d.meet,status:d.status!})):rows.filter(r=>r.kind==='booking'&&r.details?.start).map(r=>({id:r.id,kind:r.body,start:r.details!.start!,duration:60,status:'예약',link:r.details?.link}))
 const upcoming=events.filter(e=>e.status==='예약'&&Date.parse(e.start)+e.duration*60000>now).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start))
 const booked=new Set(upcoming)
 const past=events.filter(e=>!booked.has(e)).sort((a,b)=>Date.parse(b.start)-Date.parse(a.start))
 const calendarRows=[...upcoming,...past.map(r=>({...r,status:r.status==='예약'?'지난 일정':r.status,link:undefined}))].filter(r=>Number.isFinite(Date.parse(r.start))).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start))
 const charges=ops.filter(({data:d})=>d.type==='aude-charge'&&!d.archived&&!!d.amount).sort((a,b)=>b.created_at.localeCompare(a.created_at))
 const due=charges.reduce((sum,r)=>sum+chargeTotals(r.data).due,0)
 const unsigned=packets.filter(p=>!p.signed_at).length
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'})
 const birth=m.birth_date
 const age=birth?Number(today.slice(0,4))-Number(birth.slice(0,4))-Number(today.slice(5)<birth.slice(5)):0
 const title=profile.find(p=>p[0]===screen)?.[1]
 if(apply){
  const state=await intakeForRequest()
  const type=intent==='assessment'?'assessment':'counseling'
  if(!state[type==='assessment'?'assessmentOpen':'counselingOpen'])return <div className="arBlock"><h1>{state===unavailable?'접수 상태 확인':(type==='assessment'?'심리검사':'개인상담')+' 접수 마감'}</h1><p>{notice(state,!state.counselingOpen&&!state.assessmentOpen?'both':type)}</p><Link className="arLine" href="/account">아우데 룸으로 돌아가기</Link><a className="arLine" href="https://pf.kakao.com/_leZDX/chat" target="_blank" rel="noopener noreferrer">카카오톡 문의하기 ↗</a></div>
 }
 const choices=<Choices intent={intent}/>
 return <>
 {home&&<>
 <SharedCalendar today={today} requested={!!requests.length} rows={calendarRows}/>
 <Panel view="home">
 {(unsigned>0||due>0)&&<div className="arBlock"><h2>확인이 필요해요</h2>
 {unsigned>0&&<Link className="arLine" href={href('papers')}><FileText size={19}/>작성할 서류 {unsigned}건<ChevronRight size={17}/></Link>}
 {due>0&&<Link className="arLine" href={href('payments')}><WalletCards size={19}/>결제 예정 {won(due)}<ChevronRight size={17}/></Link>}</div>}
 {choices}
 <div className="arFoot"><div className="arHelp"><a href={'mailto:'+contactEmail}><span><Mail size={18} aria-hidden="true"/></span>이메일 문의</a><a target="_blank" rel="noreferrer" href="https://pf.kakao.com/_leZDX/chat"><span><MessageCircle size={18} aria-hidden="true"/></span>카카오톡 문의</a></div></div>
 </Panel>

 </>}
 {apply&&<div className="application arBlock">
 <form key={intent} action={save.bind(null,id,false,randomUUID())}><input type="hidden" name="kind" value="request"/>
 {birth?<input type="hidden" name="age" value={age>=50?'50대 이상':Math.floor(age/10)+'0대'}/>:<label>연령대<select name="age" required defaultValue=""><option disabled value="">선택</option>{['10대','20대','30대','40대','50대 이상'].map(a=><option key={a}>{a}</option>)}</select></label>}
 <ServicePicker region={m.region} key={intent} email={m.delivery_email||m.email||''} intent={intent} forms={defaults.filter(d=>linked.includes(d.key))}/></form></div>}
 {title&&<div className="arBlock arMemberPage">
 <div className="roomHeading">{screen!=='profile'&&!history&&<Link href={href('profile')} aria-label="마이페이지로 돌아가기"><ChevronLeft size={21}/></Link>}<h1>{title}</h1></div>
 {screen==='profile'&&<><Profile key={saved||error||id} m={{name:m.name,gender:m.gender,birth_date:birth,region:m.region,phone:m.phone,email:m.email,delivery_email:m.delivery_email}} channel={channels.sms?'sms':channels.kakao?'kakao':null}/>
 <nav className="roomMenu" aria-label="마이페이지 메뉴">{profile.slice(2).map(([v,label])=>{
 const Icon=v==='requests'?ClipboardList:v==='papers'?FileSignature:WalletCards
 return <Link key={v} href={href(v)}><Icon size={21} strokeWidth={1.6}/>{label}<ChevronRight size={17}/></Link>
 })}</nav><Exit withdraw/></>}

 {history&&<History key={saved||'history'} initial={saved==='asked'||error==='cancel'} applications={<>
 {!applications.length&&<div className="roomEmpty"><ClipboardList aria-hidden="true" size={34} strokeWidth={1.4}/><p>아직 신청 내역이 없어요.</p></div>}
 {applications.map(r=>{
 const accepted=['등록','접수'].includes(r.state)
 const pending=['신규','확인','보류'].includes(r.state)
 return <section key={r.id}>
 <a className="arLine" href={'/forms?app=1&id='+r.id+'&member='+id}><strong>{r.body}</strong><ChevronRight size={17}/></a>
 <small>{date(r.sent_at)} · {accepted?'접수 완료':r.state==='취소'?'신청 취소':r.state==='거절'?'접수 종료':'검토 중'}</small>
 {pending&&<Cancel id={r.id}/>}
 {accepted&&<a href={href('chat')}>일정 조율 및 접수 취소 문의 →</a>}
 </section>})}</>} visits={<>
 <div className="roomCounts"><div>완료 회기<strong>{timeline.count}회</strong></div><div>예약 회기<strong>{timeline.planned}회</strong></div></div>
 {timeline.next&&<p>다음 상담 · {timeline.count+1}회기 · {stamp(timeline.next)}</p>}
 {!timeline.rows.length&&<div className="roomEmpty"><CalendarDays aria-hidden="true" size={34} strokeWidth={1.4}/><p>등록된 일정이 없어요.</p></div>}
 {[...timeline.rows].reverse().map(({id,data:d})=>{
 const charge=ops.find(r=>r.id===d.chargeId&&r.data.type==='aude-charge')?.data
 const number=timeline.numbers.get(id)
 const upcoming=d.status==='예약'&&Date.parse(d.startAt!)>now
 const asked=messages.some(m=>m.token===id+'/'+d.startAt)
 const label=/검사|해석/.test(d.kind||'')?'검사':'상담'
 const status=d.status==='예약'?upcoming?label+' 대기':'진행 확인 중':d.status==='완료'?label+' 완료':d.status
 return <section key={id}>
 <div className="arLine"><strong>{d.kind||'상담'}{number?' · '+number+'회기':''}</strong>{!!charge?.amount&&<span>{won(charge.amount)}</span>}</div>
 <small>{stamp(d.startAt!)}</small>
 <b>{payment(charge)} · {status}</b>
 {upcoming&&(asked?<a href={href('chat')}>취소 요청 보냄 · 1:1 대화 보기 →</a>:<Cancel id={id} start={d.startAt} paid={!!charge&&chargeTotals(charge).net>0}/>)}
 </section>})}
 <Link className="roomMore" href={href('payments')}>전체 결제 내역 보기<ChevronRight size={17}/></Link>
 </>}/>}
 {screen==='papers'&&<>{!packets.length&&<div className="roomEmpty"><FileSignature aria-hidden="true" size={34} strokeWidth={1.4}/><p>아직 받은 서류가 없어요.</p></div>}{packets.map(p=><a className="arLine" key={p.id} href={'/forms?id='+p.id+'&member='+id}>{p.titles}<small>{p.signed_at?(p.titles.includes('개인심리상담')?'서명 완료':'작성 완료'):'작성 대기'}</small><ChevronRight size={17}/></a>)}
 <Link className="roomMore" href={href('requests')}>신청서와 동의 내역 보기<ChevronRight size={17}/></Link>
 {rows.filter(r=>r.kind==='file'&&!['학생 인증 완료','재학증명서'].includes(r.details?.category||'')).map(r=><a className="arLine" key={r.id} href={'/account/file?member='+id+'&file='+r.id}>{r.body}<ChevronRight size={17}/></a>)}</>}
 {screen==='payments'&&<>{!charges.length&&<div className="roomEmpty"><WalletCards aria-hidden="true" size={34} strokeWidth={1.4}/><p>결제 내역이 없어요.</p></div>}{charges.map(({id,data:d})=><div className="arLine" key={id}><span>{d.title}<br/><small>{d.date} · {chargeStatus(d)}</small></span><strong>{won(d.amount||0)}</strong></div>)}{due>0&&<Link href={href('chat')}>결제 방법 문의하기 →</Link>}</>}
 </div>}
 </>
}
