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
import Desk from '../../account/Desk'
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
export default async function Profile({m,tab,error,saved}:{m:Member,tab?:string,error?:string,saved?:string}){
 const base='/admin/members?member='+m.id
 if(tab==='papers'&&m.linked_case)redirect('/admin/clients?client='+m.linked_case+'&tab=papers')
 const active=['history','chat'].includes(tab||'')?tab:'info'
 const rows:{kind:string;body:string;sent_at:string;id:string;details:{reason?:string;start?:string;category?:string}}[]=await (await db('/rest/v1/member_preview_items?client_id=eq.'+m.id+'&kind=neq.chat&select=id,body,kind,sent_at,details:details->reason,start:details->start&order=sent_at.desc')).json().then(rows=>rows.map((r:{details:string;start:string})=>({...r,details:{reason:r.details,start:r.start}})))
 const columns='id,created_at,clientName:data->>clientName,name:data->>name,clientCode:data->>clientCode,type:data->>type,adminManagedClient:data->>adminManagedClient,admissionStatus:data->>admissionStatus'+(m.linked_case?',primaryComplaint:data->>primaryComplaint,sessions:data->sessions,nextSessionAt:data->>nextSessionAt':'')
 const found=!m.application&&!m.linked_case?[]:await (await db(path+'select='+columns+'&data->>adminManagedClient=eq.true&data->>admissionStatus=eq.'+encodeURIComponent('확정')+'&limit=1000'+(m.linked_case?'&id=eq.'+m.linked_case:''))).json()
 const choices:Case[]=found.map((row:Case['data']&{id:string,created_at:string})=>({id:row.id,created_at:row.created_at,data:row}))
 const clients=choices.filter(c=>isConfirmedClient(c.data)&&(c.data.type!=="member-case"||c.id===m.linked_case)),client=clients.find(c=>c.id===m.linked_case)
 const sessions=[...(client?.data.sessions||[])].sort((a,b)=>a.date.localeCompare(b.date))
 const calendar=client?(await getOperations(client.id)).filter(r=>r.data.type==='aude-appointment'&&r.data.clientId===client.id):[]
 const next=calendar.length?calendar.filter(r=>!r.data.archived&&r.data.status==='예약'&&Date.parse(r.data.startAt!)>Date.now()).map(r=>r.data.startAt!).sort()[0]:rows.map(r=>r.details.start).concat(client?.data.nextSessionAt).filter((s):s is string=>!!s&&Date.parse(s)>Date.now()).sort()[0]
 const reason=rows.filter(r=>r.kind==='request').at(-1)?.details.reason
 const history=active!=='history'?[]:[...calendar.filter(r=>!r.data.archived).map(r=>({when:r.data.startAt!,label:r.data.kind||'예약',body:r.data.status})),...rows.filter(r=>!calendar.length||r.kind!=='booking').map(r=>({when:r.sent_at,label:r.kind==='request'?'신청':r.kind==='booking'?'예약':'파일',body:r.body+(r.details.start?' · '+date(r.details.start):'')})),...sessions.map(s=>({when:s.date,label:s.sessionNo+'회기',body:s.summary})),...(await (await db('/rest/v1/aude_form_packets?client_id=eq.'+m.id+'&select=titles,created_at,signed_at,cancelled_at')).json()).flatMap((p:{titles:string;created_at:string;signed_at?:string;cancelled_at?:string})=>[{label:'서류 요청',when:p.created_at,body:p.titles},...(p.signed_at||p.cancelled_at?[{label:p.cancelled_at?'요청 취소':'서류 제출',when:p.signed_at||p.cancelled_at,body:p.titles}]:[])])].sort((a,b)=>b.when.localeCompare(a.when))
 return <main className="auOffice profile"><Link href="/admin/members">‹ 회원 목록</Link>
 <header><div><h1>{m.name} <em>{m.withdrawn_at?"탈퇴":m.stage}</em></h1><small>{[m.case_no,m.gender,ageLabel(m.birth_date),m.region].filter(Boolean).join('　·　')}</small></div>
 {m.preview&&!m.withdrawn_at&&<form action={openDemo.bind(null,m.id)}><button type="submit">테스트 회원으로 보기</button></form>}
 {client?<Link className="blue" href={'/admin/clients?client='+client.id}>내담자 보기 ↗</Link>:!m.withdrawn_at&&m.application&&(['보류','거절'].includes(m.application.state)?<Link href={'/admin/applications?request='+m.application.id}>{m.application.state} · 신청 보기</Link>:<Link href={'/admin/applications?request='+m.application.id}>신청 보기 ↗</Link> )}</header>
 <div className="profileGrid"><div><nav>{[['info','상세정보'],['history','내역'],['chat','1:1 메시지']].map(([key,title])=><a key={key} aria-current={active===key?'page':undefined} href={base+'&tab='+key}>{title}</a>)}</nav>
 {error==='link'&&<p role="alert">이미 연결된 사례이거나 정보가 변경되었습니다. 사례번호를 확인하세요.</p>}
 {active==='info'&&client&&<><section><h2>상담 현황</h2><dl>{[['진행 회기',client?sessions.length+'회기':'—'],['다음 예약',date(next)],['첫 상담',date(sessions[0]?.date)],['최근 상담',date(sessions.at(-1)?.date)]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>
 <section><h2>주요 호소문제 {client&&<a href={'/admin/clients?client='+client.id}>상담기록에서 수정 ↗</a>}</h2><p>{client?.data.primaryComplaint||'아직 작성한 기록이 없습니다.'}</p>
 <h2>최초 신청 사유</h2><p>{reason||'기재된 내용이 없습니다.'}</p></section>
 </>}
 {(client||m.application)&&active==="info"&&client?.data.type!=="member-case"&&<details><summary>{client?'연결된 내담자 · '+(client.data.clientName||client.data.name):'기존 내담자 기록 연결'}</summary><form action={match.bind(null,m.id,m.linked_case||'')}>{client?<button>연결 해제</button>:<><select name="case" required defaultValue=""><option value="" disabled>내담자 선택</option>{clients.map(c=><option key={c.id} value={c.id}>{c.data.clientCode||'C-'+c.created_at.slice(0,4)+'-'+c.id.slice(0,5).toUpperCase()} · {c.data.clientName||c.data.name}</option>)}</select><label><input name="checked" type="checkbox" required/> 동일인임을 확인했습니다.</label><button>연결</button></>}</form></details>}
 {active==='history'&&<section>{history.length===0&&<p>등록된 내역이 없습니다.</p>}{history.map((h,i)=><div className="event" key={i}><small>{date(h.when)}</small><div><strong>{h.label}</strong><p>{h.body}</p></div></div>)}</section>}
 {active==='chat'&&!m.application&&<p>신청 후 대화를 시작할 수 있습니다.</p>}{active==='chat'&&m.application&&<div className="memberPreview"><div className="memberDesk"><div id="conversation"><Room memberId={m.id} clientId={m.id}/></div></div></div>}
 {error==='admission'&&<p role='alert'>신청서를 다시 확인해 주세요. 등록하지 못했습니다.</p>}
 {active!=='chat'&&active!=='history'&&<div className="memberPreview"><Desk member={m} office error={error} saved={saved} section='info'/></div>}
 </div><aside><h2>회원 정보</h2><dl>{[['휴대전화',m.phone],['가입 시 수신 이메일',m.delivery_email||m.email],['생년월일',m.birth_date],['거주지역',m.region],['가입일',date(m.created_at).split(' 오후')[0].split(' 오전')[0]]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v||'—'}</dd></div>)}</dl>
 {client&&<><hr/><a href={'/admin/clients?client='+client.id}>상담기록 · 심리검사 ↗</a></>}
 </aside></div></main>
}

