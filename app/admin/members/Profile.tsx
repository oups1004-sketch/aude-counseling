import Link from 'next/link'
import {cookies} from 'next/headers'
import {randomBytes} from 'node:crypto'
import {digest} from '../../lib/tat'
async function openDemo(demoId:string){
 'use server'
 if(!validId(demoId)||!await admin())redirect('/admin')
 const token=randomBytes(32).toString('hex')
 const r=await db('/rest/v1/aude_members?select=id&id=eq.'+demoId+'&preview=is.true&withdrawn_at=is.null',{
 method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({session_hash:digest(token),session_until:new Date(Date.now()+3600000).toISOString()})})
 if(!r.ok||(await r.json()).length!==1)redirect('/admin/members')
 ;(await cookies()).set('aude_member_preview',token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/',maxAge:3600})
 redirect('/account')
}
import {supabaseAdminRequest as db} from '../../lib/supabase'
import {admin,validId} from '../../lib/tat'
import {isConfirmedClient} from '../../lib/client-eligibility'
import {redirect} from 'next/navigation'
import Admit from './Admit'
import './member-panel.css'

import {getOperations} from '../../lib/operations'
import Room from '../../room/Room'
import type {Member} from './page'
import './profile.css'
export function ageLabel(birth?:string){
 if(!birth)return '—'
 const t=new Date(Date.now()+32400000).toISOString().slice(0,10)
 return '만 '+(Number(t.slice(0,4))-Number(birth.slice(0,4))-Number(t.slice(5)<birth.slice(5)))+'세'
}
const path='/rest/v1/counseling_requests?'
const date=(s?:string)=>s?s.length===10?s:new Date(s).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'}):'—'
type Case={id:string;created_at:string;data:{type?:string;clientCode?:string;clientName?:string;name?:string;primaryComplaint?:string;nextSessionAt?:string;assessments?:unknown[];sessions?:{date:string;sessionNo:number;summary:string}[]}}
async function match(id:string,old:string,data:FormData){
 'use server'
 if(!await admin()||!validId(id))redirect('/admin')
 const link=String(data.get('case')||'')
 const back='/admin/members?member='+id
 if(old){
 const [current]=await (await db(path+'select=type:data->>type&id=eq.'+old)).json()
 if(current?.type==='member-case')redirect(back+'&error=link')
 }
 if(link){
 if(!(await (await db('/rest/v1/aude_latest_application?select=id&client_id=eq.'+id)).json()).length)redirect(back+'&error=link')
 if(!validId(link))redirect(back)
 const [r]=await (await db(path+'select=data&id=eq.'+link)).json()
 if(r?.data?.type==='member-case'||!isConfirmedClient(r?.data)||!data.has('checked'))redirect(back+'&error=link')
 }
 const res=await db('/rest/v1/aude_members?id=eq.'+id+'&linked_case='+(old?'eq.'+old:'is.null'),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({linked_case:link||null})}).catch(()=>null)
 if(!res||!(await res.json()).length)redirect(back+'&error=link')
 redirect(back)
}
export default async function Profile({m,tab,error,saved,embedded}:{embedded?:boolean;m:Member,tab?:string,error?:string,saved?:string}){
 const base='/admin/members?member='+m.id
 if(tab==='papers'&&m.linked_case)redirect('/admin/clients?client='+m.linked_case+'&tab=papers')
 const active=tab==='history'||tab==='chat'||tab==='link'?tab:'info'
 const read=async (q:string)=>(await db(q)).json()
 const historyMode=active==='history',linkMode=active==='link'
 const columns='id,created_at,clientName:data->>clientName,name:data->>name,clientCode:data->>clientCode,type:data->>type,adminManagedClient:data->>adminManagedClient,admissionStatus:data->>admissionStatus'+(m.linked_case?',sessions:data->sessions,nextSessionAt:data->>nextSessionAt':'')
 const [items,found,calendarRows,packets]=active==='chat'?[[],[],[],[]]:await Promise.all([
  linkMode?[]:read('/rest/v1/member_preview_items?client_id=eq.'+m.id+'&kind='+(historyMode?'neq.chat':'in.(request,booking)')+'&select=id,body,kind,sent_at,start:details->>start&order=sent_at.desc'),
  m.linked_case||linkMode&&m.application?read(path+'select='+columns+'&data->>adminManagedClient=eq.true&data->>admissionStatus=eq.'+encodeURIComponent('확정')+'&limit=1000'+(m.linked_case?'&id=eq.'+m.linked_case:'')):[],
  m.linked_case&&!linkMode?getOperations(m.linked_case,true):[],
  historyMode?read('/rest/v1/aude_form_packets?client_id=eq.'+m.id+'&select=titles,created_at,signed_at,cancelled_at'):[]
 ])
 const rows=(items as {id:string;kind:string;body:string;sent_at:string;start?:string}[]).map(r=>({...r,details:{start:r.start}}))
 const choices:Case[]=found.map((row:Case['data']&{id:string,created_at:string})=>({id:row.id,created_at:row.created_at,data:row}))
 const clients=choices.filter(c=>isConfirmedClient(c.data)&&(c.data.type!=="member-case"||c.id===m.linked_case)),client=clients.find(c=>c.id===m.linked_case)
 const sessions=client?.data.sessions||[]
 const calendar=(calendarRows as Awaited<ReturnType<typeof getOperations>>).filter(r=>r.data.type==='aude-appointment'&&r.data.clientId===client?.id)
 const next=(calendar.length?calendar.filter(r=>!r.data.archived&&r.data.status==='예약').map(r=>r.data.startAt):rows.filter(r=>r.kind==='booking').map(r=>r.start).concat(client?.data.nextSessionAt)).filter((s):s is string=>!!s&&Date.parse(s)>Date.now()).sort()[0]
 const requests=rows.filter(r=>r.kind==='request')
 const latest=requests[0]
  const history=active!=='history'?[]:[...calendar.filter(r=>!r.data.archived).map(r=>({when:r.data.startAt!,label:r.data.kind||'예약',body:r.data.status})),...rows.filter(r=>!calendar.length||r.kind!=='booking').map(r=>({when:r.sent_at,label:r.kind==='request'?'신청':r.kind==='booking'?'예약':'파일',body:r.body+(r.details.start?' · '+date(r.details.start):'')})),...sessions.map(s=>({when:s.date,label:s.sessionNo+'회기',body:s.summary})),...packets.flatMap((p:{titles:string;created_at:string;signed_at?:string;cancelled_at?:string})=>[{label:'서류 요청',when:p.created_at,body:p.titles},...(p.signed_at||p.cancelled_at?[{label:p.cancelled_at?'요청 취소':'서류 제출',when:p.signed_at||p.cancelled_at,body:p.titles}]:[])])].sort((a,b)=>b.when.localeCompare(a.when))
 const info=[['휴대전화',m.phone?.replace(/^(\d{3})(\d{3,4})(\d{4})$/,'$1-$2-$3')],['이메일',m.delivery_email||m.email||'미등록'],['생년월일',m.birth_date&&m.birth_date+' · '+ageLabel(m.birth_date)],['성별',m.gender],['거주지역',m.region],['가입일',new Date(m.created_at).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'})]]
 return <div className={'mpCard'+(embedded?'':' mpStandalone')}>
 {!embedded&&<Link href={active==='info'?'/admin/members':base}>‹ {active==='info'?'회원 목록':'회원 상세'}</Link>}
 <div className="mpHead"><div><h1>{m.name} <em>{m.withdrawn_at?'탈퇴':m.stage||'회원'}</em></h1><small>{m.case_no}</small></div>
 <details><summary aria-label="회원 관리 메뉴">•••</summary><div>
 <Link prefetch={false} href={base+'&tab=history'}>전체 이용 내역</Link>
 {(m.application||client)&&!m.withdrawn_at&&client?.data.type!=='member-case'&&<Link prefetch={false} href={base+'&tab=link'}>내담자 연결 관리</Link>}
 {m.preview&&!m.withdrawn_at&&<form action={openDemo.bind(null,m.id)}><button>테스트 회원으로 보기</button></form>}
 </div></details></div>
 {error&&<p role="alert">회원 연결 또는 신청 정보를 확인해 주세요.</p>}
 {active==='info'&&<>
 <dl className="mpInfo">{info.map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value||'—'}</dd></div>)}</dl>
 <dl className="mpNumbers">{[['진행 회기',client?sessions.length+'회기':'—'],['다음 예약',date(next)],['신청 내역',requests.length+'건']].map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
 <h2>최근 신청</h2>
 {latest?<Link prefetch={false} className="mpLatest" href={'/forms?app=1&office=1&member='+m.id+'&id='+latest.id}>{latest.body}<small>{date(latest.sent_at)}</small></Link>:<p>아직 신청 내역이 없습니다.</p>}
 <div className="mpFoot">{m.application&&!m.withdrawn_at&&<Link prefetch={false} href={base+'&tab=chat'}>1:1 메시지</Link>}
 {client?<Link prefetch={false} href={'/admin/clients?client='+client.id}>내담자 관리 열기 →</Link>:m.application&&<Link prefetch={false} href={'/admin/applications?request='+m.application.id}>신청 관리 →</Link>}</div></>}
 {linkMode&&<div className="auOffice profile"> {(client||m.application)&&client?.data.type!=="member-case"&&<details open><summary>{client?'연결된 내담자 · '+(client.data.clientName||client.data.name):'기존 내담자 기록 연결'}</summary><form action={match.bind(null,m.id,m.linked_case||'')}>{client?<button>연결 해제</button>:<><select name="case" required defaultValue=""><option value="" disabled>내담자 선택</option>{clients.map(c=><option key={c.id} value={c.id}>{c.data.clientCode||'C-'+c.created_at.slice(0,4)+'-'+c.id.slice(0,5).toUpperCase()} · {c.data.clientName||c.data.name}</option>)}</select><label><input name="checked" type="checkbox" required/> 동일인임을 확인했습니다.</label><button>연결</button></>}</form></details>}
{client?.data.type==='member-case'&&<p>등록된 내담자입니다.</p>}</div>}
 {historyMode&&<div className="auOffice profile"><section><h2>전체 이용 내역</h2>{!history.length&&<p>등록된 내역이 없습니다.</p>}{history.map((h,i)=><div className="event" key={i}><small>{date(h.when)}</small><div><strong>{h.label}</strong><p>{h.body}</p></div></div>)}
 {requests.map(r=><p key={r.id}><Link prefetch={false} href={'/forms?app=1&office=1&member='+m.id+'&id='+r.id}>{date(r.sent_at)} 신청서 보기</Link></p>)}</section></div>}
 {active==='chat'&&(m.application?<div className="memberPreview"><div className="memberDesk"><div id="conversation"><Room memberId={m.id} clientId={m.id}/></div></div></div>:<p>신청 후 대화를 시작할 수 있습니다.</p>)}
 </div>
}
