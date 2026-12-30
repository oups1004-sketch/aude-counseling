import {previewVisits} from '../lib/preview-visits'
import RefundSummary from '../lib/RefundSummary'
import {Progress,Done,type Intake} from './Progress'
import History,{Cancel} from './History'
import {sessions,payment,stamp} from './session-history'
import {getApplicationStatus} from '../lib/counseling-status'
import {notice,unavailable} from '../intake'
const intakeForRequest=cache(()=>getApplicationStatus().catch(()=>unavailable))
import {Suspense,cache} from 'react'
import RoomWelcome from './RoomWelcome'
import RoomTabs,{Panel,SharedCalendar} from './RoomTabs'
import Link from 'next/link'
import {ChevronLeft,FileSignature,FilePenLine,CalendarDays,House,MessagesSquare,UserRound,ArrowUpRight,ChevronRight,FileText,WalletCards,ClipboardList} from 'lucide-react'
import {randomUUID} from 'node:crypto'
import {supabaseAdminRequest} from '../lib/supabase'
import {trustedOperation} from '../lib/operations'
import {memberPaymentLinks} from '../lib/payapp'
import {chargeTotals,chargeStatus,type OperationRow} from '../lib/operations-model'
import {linked,defaults} from '../forms/model'
import {listPackets} from '../forms/server'
import {Exit,Profile} from './RoomControls'
import {channels} from './phone'
import {save} from './desk-data'
import {kakaoChat} from '../office-contact'
import ServicePicker from './ServicePicker'
import './member-room.css'

type Member={id:string;name:string;phone:string;email?:string;delivery_email?:string;linked_case?:string;gender?:string;birth_date?:string;region?:string}
type Entry={id:string;kind:string;sent_at:string;body:string;details?:{start?:string;link?:string;category?:string}}
type EventRow={paymentPending?:boolean;sessionNo?:number;id:string;kind:string;start:string;duration:number;link?:string;status:string}
const tabs=[['home','홈',House],['schedule','내 일정',CalendarDays],['profile','마이페이지',UserRound]] as const
const profile=[['profile','마이페이지'],['requests','상담 내역'],['papers','서류함'],['payments','결제 내역']] as const
const href=(v:string)=>v==='home'?'/account':'/account?view='+v
const date=(s:string)=>new Date(s).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'short',year:'numeric'})
const won=(n:number)=>n.toLocaleString('ko-KR')+'원'
type RoomProps={member:Member;view?:string;intent?:string;saved?:string;error?:string}
async function Choices({intent,active}:{intent?:string;active:Intake[]}){
 const status=await intakeForRequest()
 if(!status.counselingOpen&&!status.assessmentOpen)return <div className="arBlock"><h2>{status===unavailable?'접수 상태 확인':'신규 신청 마감'}</h2><p>{notice(status,'both')}</p></div>
 return <div className="arChoices">{([['counseling','개인상담',MessagesSquare],['assessment','심리검사',ClipboardList]] as const).map(([type,label,Icon])=>
  active.some(r=>r.service===type)?<Link key={type} href={href('requests')}><Icon size={22}/><span>{label} 신청 내역<small>이미 접수된 신청이 있어요.</small></span><ArrowUpRight size={18}/></Link>:!status[type==='counseling'?'counselingOpen':'assessmentOpen']?<div key={type} aria-disabled="true" style={{padding:20,borderRadius:18,background:'#efeee9',color:'#605e56',wordBreak:'keep-all',overflowWrap:'anywhere'}}><strong>{label} · 접수 마감</strong><p style={{fontSize:14,lineHeight:1.65}}>{notice(status,type)}</p></div>:<Link prefetch={false} key={type} data-chosen={intent===type} href={'/account?view=apply&apply='+type}><Icon size={22}/><span>{label} 신청<small>{type==='counseling'?'상담을 신청하고 일정을 조율해요.':'나를 더 깊이 이해하는 시간을 가져요.'}</small></span><ArrowUpRight size={18}/></Link>)}</div>
}
const read=async(path:string)=>(await supabaseAdminRequest('/rest/v1/'+path)).json()
// Only share data within one authenticated render. Never cache across members.
const previewEntries=cache(async(id:string):Promise<Entry[]>=>{
 const rows=await read('member_preview_items?select=id,kind,body,start:details->>start,link:details->>link&kind=eq.booking&order=sent_at.desc&client_id=eq.'+id)
 return rows.map((r:Entry&{start?:string;link?:string})=>({...r,details:{start:r.start,link:r.link}}))
})
export default async function MemberRoom(props:RoomProps){
 const {member:m,view,intent,error,saved}=props
 const receipt=/^(received|submitted)-([0-9a-f-]{36})$/.exec(saved||'')
 if(receipt){
  const [row]=await read('aude_request_queue?select=body,state&id=eq.'+receipt[2]+'&client_id=eq.'+m.id)
  if(row&&!['취소','거절'].includes(row.state))return <div className="arDesk"><Done service={row.body.startsWith('개인상담')?'개인상담':'심리검사'} auto={receipt[1]==='received'}/></div>
 }
 const screen=[...tabs,...profile].some(t=>t[0]===view)||view==='apply'&&intent?view!:'home'
 const shared=tabs.some(([v])=>screen===v)
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'})
 return <RoomTabs key={m.id} screen={screen}>
 <Panel view={screen}>
 {error&&<p role="alert">{error==='duplicate'?'이미 진행 중인 신청이 있어요. 아래에서 상태를 확인해 주세요.':error==='cancel'?'상태가 변경됐거나 취소를 처리하지 못했어요. 내역을 확인하고 다시 시도해 주세요.':error==='capacity'?'접수가 마감되어 신청서가 제출되지 않았어요.':error==='status'?'접수 상태를 확인하지 못해 제출되지 않았어요. 잠시 후 다시 시도해 주세요.':error==='password'?'현재 비밀번호를 확인해 주세요.':error==='region'?'거주지역을 확인해 주세요.':error==='code'?'새 번호 인증을 다시 진행해 주세요.':error==='changed'?'양식이 변경됐어요. 새 신청서를 열어 주세요.':'저장하지 못했어요. 입력 내용을 확인해 주세요.'}</p>}
 {saved&&!receipt&&<p role="status">{saved==='cancelPending'?'취소 요청을 접수했어요. 센터 확인 후 취소가 확정됩니다.':saved==='cancelled'?'신청을 취소했어요.':saved==='request'?'신청서를 접수했어요. 카카오톡 채널에서 일정을 조율해 주세요.':'저장했어요.'}</p>}
 </Panel>
 {shared&&<>
 <Panel view="home"><RoomWelcome name={m.name} today={today}/></Panel>
 <Panel view="schedule"><h1>내 일정</h1></Panel>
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

 const [rows,ops,packets,active,tickets,closed]:[Entry[],OperationRow[],Awaited<ReturnType<typeof listPackets>>,Intake[],{target_id:string}[],{id:string}[]]=await Promise.all([
   home?previewEntries(id):screen==='papers'?read('member_preview_items?select=id,kind,sent_at,body'+(screen==='papers'?',start:details->>start,link:details->>link,category:details->>category':'')+'&kind=in.('+kinds+')&order=sent_at.desc&client_id=eq.'+id).then(list=>list.map((r:Entry&{start?:string;link?:string;category?:string})=>({...r,details:{start:r.start,link:r.link,category:r.category}}))):[],
   needOps&&caseId?read('counseling_requests?select=id,data,created_at&data->>type='+(home||history?'in.(aude-appointment,aude-charge)':'eq.aude-charge')+'&data->>clientId=eq.'+caseId).then(list=>list.filter(trustedOperation)):[],
   home?read('aude_form_packets?select=id,titles,created_at,signed_at&cancelled_at=is.null&order=created_at.desc&client_id=eq.'+id):screen==='papers'?listPackets(id):[],
   home||apply?read('aude_active_intake?select=id,state,body,sent_at,service&order=sent_at.desc&client_id=eq.'+id):[],
   home||history?read('aude_cancel_inbox?select=target_id&resolved_at=is.null&member_id=eq.'+id):[],
   history?read('member_preview_items?select=id&intake_closed_at=not.is.null&client_id=eq.'+id):[]
 ])

 if(needOps&&caseId)ops.push(...await previewVisits(caseId,id))
 const appointments=ops.filter(r=>r.data.type==='aude-appointment')
 const now=Date.now()
 const timeline=sessions(ops,now)
 const applications:{id:string;body:string;state:string;sent_at:string}[]=history?
   await read('aude_request_queue?select=id,body,state,sent_at&client_id=eq.'+id+'&order=sent_at.desc'):[]
 const confirmed=(chargeId?:string)=>{if(!chargeId)return true;const d=ops.find(r=>r.id===chargeId&&r.data.type==='aude-charge')?.data;return !!d&&!d.archived&&!chargeTotals(d).refunded&&chargeTotals(d).due===0}
 const events:EventRow[]=appointments.length?appointments.filter(({data:d})=>!d.archived&&d.startAt&&['예약','완료','불참','취소'].includes(d.status||'')).map(({id,data:d})=>({id,kind:(id.startsWith('preview-')?'[가상] ':'')+(d.kind||'상담'),start:d.startAt!,duration:d.duration||60,sessionNo:timeline.numbers.get(id)??(['취소','불참'].includes(d.status||'')?d.sessionNo:undefined),link:confirmed(d.chargeId)?d.meet:undefined,status:d.status!,paymentPending:!confirmed(d.chargeId)})):rows.filter(r=>r.kind==='booking'&&r.details?.start).map(r=>({id:r.id,kind:r.body,start:r.details!.start!,duration:60,status:'예약',link:r.details?.link}))
 const upcoming=events.filter(e=>e.status==='예약'&&Date.parse(e.start)+e.duration*60000>now).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start))
 const booked=new Set(upcoming)
 const past=events.filter(e=>!booked.has(e)).sort((a,b)=>Date.parse(b.start)-Date.parse(a.start))
 const calendarRows=[...upcoming,...past.map(r=>({...r,status:r.status==='예약'?'지난 일정':r.status,link:undefined}))].filter(r=>Number.isFinite(Date.parse(r.start))).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start))
 const charges=ops.filter(({data:d})=>d.type==='aude-charge'&&(!d.archived||chargeTotals(d).received>0)&&!!d.amount).sort((a,b)=>b.created_at.localeCompare(a.created_at))
 const links=screen==='payments'&&charges.some(r=>r.data.payapp?.state==='requested')?await memberPaymentLinks(id):new Map<string,string>()
 const due=charges.reduce((sum,r)=>sum+chargeTotals(r.data).due,0)
 const pendingDocs=packets.filter(p=>!p.signed_at)
 const unsigned=pendingDocs.length
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'})
 const birth=m.birth_date
 const age=birth?Number(today.slice(0,4))-Number(birth.slice(0,4))-Number(today.slice(5)<birth.slice(5)):0
 const title=profile.find(p=>p[0]===screen)?.[1]
 if(apply){
  if(active.some(r=>r.service===intent))return <section className="arBlock"><h1>이미 진행 중인 신청이 있어요.</h1><Link className="arLine" href="/account">아우데룸에서 상태 확인하기 →</Link></section>
  const state=await intakeForRequest()
  const type=intent==='assessment'?'assessment':'counseling'
  if(!state[type==='assessment'?'assessmentOpen':'counselingOpen'])return <div className="arBlock"><h1>{state===unavailable?'접수 상태 확인':(type==='assessment'?'심리검사':'개인상담')+' 접수 마감'}</h1><p>{notice(state,!state.counselingOpen&&!state.assessmentOpen?'both':type)}</p><Link className="arLine" href="/account">아우데 룸으로 돌아가기</Link><a className="arLine" href={kakaoChat} target="_blank" rel="noopener noreferrer">카카오톡 문의하기 ↗</a></div>
 }
 const choices=<Choices intent={intent} active={active}/>
 const waiting=tickets.map(t=>t.target_id)
 const paper=packets.find(p=>p.titles.includes('개인심리상담 동의서'))
 const bookings=upcoming.filter(e=>appointments.some(a=>a.id===e.id)&&Date.parse(e.start)>now)
 const tracks=active.map(row=><Progress key={row.id} row={row} waiting={waiting} paper={paper&&Date.parse(paper.created_at)>=Date.parse(row.sent_at)?paper:undefined}/>)
 const schedule=bookings.map(booking=><Progress key={booking.id} booking={booking} waiting={waiting}/>)
 return <>
 {home&&<>

 <Panel view="home">
 {unsigned>0&&<Link className="auPaperNudge" href={unsigned===1?'/forms?id='+pendingDocs[0].id+'&member='+id:href('papers')}><span><FilePenLine size={22}/></span><div><strong>작성할 서류 {unsigned}건</strong><small>{pendingDocs[0].titles}{unsigned>1?' 외 '+(unsigned-1)+'건':''}</small></div><ChevronRight size={20}/></Link>}
 {(due>0||tracks.length>0||schedule.length>0)&&<div className="arBlock">{tracks}{schedule}
 {due>0&&<Link className="arLine" href={href('payments')}><WalletCards size={19}/>결제 예정 {won(due)}<ChevronRight size={17}/></Link>}</div>}
 </Panel>
 <SharedCalendar today={today} requested={!!active.length} rows={calendarRows}/>
 <Panel view="home">{choices}</Panel>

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

 {history&&<History key={saved||'history'} initial={error==='cancel'} applications={<>
 {!applications.length&&<div className="roomEmpty"><ClipboardList aria-hidden="true" size={34} strokeWidth={1.4}/><p>아직 신청 내역이 없어요.</p></div>}
 {applications.map(r=>{
 const cancelled=closed.some(c=>c.id===r.id)
 const accepted=!cancelled&&['등록','접수','확정'].includes(r.state)
 const pending=['신규','확인','보류'].includes(r.state)
 return <section key={r.id}>
 <a className="arLine" href={'/forms?app=1&id='+r.id+'&member='+id}><strong>{r.body}</strong><ChevronRight size={17}/></a>
 <small>{date(r.sent_at)} · {cancelled?'신청 취소 완료':accepted?'접수 완료':r.state==='취소'?'신청 취소':r.state==='거절'?'접수 종료':'검토 중'}</small>
 {pending&&<Cancel id={r.id}/>}
 {accepted&&<a href={kakaoChat} target="_blank" rel="noopener noreferrer">일정 조율 및 접수 취소 문의 →</a>}
 </section>})}</>} visits={<>
 <div className="roomCounts"><div>완료 회기<strong>{timeline.count}회</strong></div><div>예약 회기<strong>{timeline.planned}회</strong></div></div>
 {timeline.next&&<p>다음 상담 · {timeline.count+1}회기 · {stamp(timeline.next)}</p>}
 {!timeline.rows.length&&<div className="roomEmpty"><CalendarDays aria-hidden="true" size={34} strokeWidth={1.4}/><p>등록된 일정이 없어요.</p></div>}
 {[...timeline.rows].reverse().map(({id,data:d})=>{
 const charge=ops.find(r=>r.id===d.chargeId&&r.data.type==='aude-charge')?.data
 const number=timeline.numbers.get(id)??(['취소','불참'].includes(d.status||'')?d.sessionNo:undefined)
 const upcoming=d.status==='예약'&&Date.parse(d.startAt!)>now
 const label=/검사|해석/.test(d.kind||'')?'검사':'상담'
 const status=d.status==='예약'?upcoming?label+' 대기':'진행 확인 중':d.status==='완료'?label+' 완료':d.status
 return <section key={id}>
 <div className="arLine"><strong>{id.startsWith('preview-')?'[가상] ':''}{d.kind||'상담'}{number?' · '+number+'회기':''}</strong>{!!charge?.amount&&<span>{won(charge.amount)}</span>}</div>
 <small>{stamp(d.startAt!)}</small>
 <b>{charge&&chargeTotals(charge).refunded?status:payment(charge)+' · '+status}</b><RefundSummary charge={charge}/>
 {upcoming&&(waiting.includes(id)?<span>취소 요청 검토 중</span>:<Cancel id={id} type="appointment"/>)}
 </section>})}
 <Link className="roomMore" href={href('payments')}>전체 결제 내역 보기<ChevronRight size={17}/></Link>
 </>}/>}
 {screen==='papers'&&<>{!packets.length&&<div className="roomEmpty"><FileSignature aria-hidden="true" size={34} strokeWidth={1.4}/><p>아직 받은 서류가 없어요.</p></div>}{packets.map(p=><a className="arLine" key={p.id} href={'/forms?id='+p.id+'&member='+id}>{p.titles}<small>{p.signed_at?(p.titles.includes('개인심리상담')?'서명 완료':'작성 완료'):'작성 대기'}</small><ChevronRight size={17}/></a>)}
 <Link className="roomMore" href={href('requests')}>신청서와 동의 내역 보기<ChevronRight size={17}/></Link>
 {rows.filter(r=>r.kind==='file'&&!['학생 인증 완료','재학증명서'].includes(r.details?.category||'')).map(r=><a className="arLine" key={r.id} href={'/account/file?member='+id+'&file='+r.id}>{r.body}<ChevronRight size={17}/></a>)}</>}
 {screen==='payments'&&<>{!charges.length&&<div className="roomEmpty"><WalletCards aria-hidden="true" size={34} strokeWidth={1.4}/><p>결제 내역이 없어요.</p></div>}{charges.map(({id,data:d})=><section key={id}><div className="arLine"><span>{d.title}{d.sessionNo&&d.title==='개인상담'?' · '+d.sessionNo+'회기':''}<br/><small>{d.date}{d.archived?' · 취소':chargeTotals(d).refunded?'':' · '+chargeStatus(d)}</small></span>{!chargeTotals(d).refunded&&<strong>{won(d.amount||0)}</strong>}</div><RefundSummary charge={d}/>{d.payapp?.state==='requested'&&links.has(id)&&chargeTotals(d).due>0&&!d.archived&&<a className="arMeet" href={links.get(id)} target="_blank" rel="noopener noreferrer"><WalletCards size={18}/> 결제하기 <ArrowUpRight size={16}/></a>}{d.payapp&&['sending','unknown','review'].includes(d.payapp.state)&&<small>결제 확인 중 · 센터에 문의해 주세요.</small>}</section>)}{due>0&&<a href={kakaoChat} target="_blank" rel="noopener noreferrer">결제 방법 문의하기 ↗</a>}</>}
 </div>}
 </>
}


