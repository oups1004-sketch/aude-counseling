import CancellationInbox from './CancellationInbox'
import QueueSearch from './QueueSearch'
import IntakeSettings from './IntakeSettings'
import OfficeSegments from '../OfficeSegments'
import Link from 'next/link'
import {redirect} from 'next/navigation'
import {defaults} from '../../forms/model'
import {notifyConsent} from '../../forms/delivery'
import {admin,validId} from '../../lib/tat'
import {supabaseAdminRequest as db} from '../../lib/supabase'
import IntakeSummary from '../IntakeSummary'
import {type Doc,type Answers} from '../../forms/model'
import {ageLabel} from './Profile'
import {Count} from './Tabs'
import Inbox from './RequestList'
import styles from './directory.module.css'
import './queue.css'
type Entry={id:string;client_id:string;name:string;case_no:string;sent_at:string;body:string;linked_case:string|null;state:string}
async function review(id:string,member:string,form:FormData){
 'use server'
 if(!await admin()||!validId(id)||!validId(member))redirect('/admin')
 const decision=String(form.get('decision'))
 if(decision==='복귀'){
 const result=await db('/rest/v1/member_preview_items?select=id&kind=eq.request&sender=eq.client&id=eq.'+id+'&client_id=eq.'+member+'&review_state=in.('+encodeURIComponent('보류,거절')+')',{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({review_state:null,seen:true})})
 redirect((await result.json()).length?'/admin/applications':'/admin/applications?error=decision')
 }
 if(!['등록','거절','보류'].includes(decision))redirect('/admin/applications')
 let key
 try{
 if(decision==='등록'){const [m]=await (await db('/rest/v1/aude_members?select=withdrawn_at&id=eq.'+member)).json();if(!m||m.withdrawn_at)throw Error('탈퇴 회원');}
 const issue=decision==='등록'&&form.get('issueSession')==='yes'
 const args={member_key:member,request_key:id,decision}
 const response=await db('/rest/v1/rpc/'+(issue?'aude_review_with_session':'aude_review_request'),{method:'POST',body:JSON.stringify(issue?{...args,template:defaults.find(d=>d.key==='session')}:args)})
 key=await response.json()
 if(issue&&key&&validId(key))await notifyConsent(member).catch(()=>false)
 }catch{redirect('/admin/applications?request='+id+'&error=decision')}
 if(decision==='등록'&&key&&validId(key))redirect('/admin/clients?client='+key)
 redirect('/admin/applications?tab='+(decision==='보류'?'hold':'rejected'))
}
const endpoint='/rest/v1/aude_request_queue?select=*'
async function remove(ids:string[],state:string){
 'use server'
 if(!await admin()||!['보류','거절'].includes(state)||!Array.isArray(ids)||!ids.length||ids.length>50||!ids.every(validId))throw Error()
 const result=await db('/rest/v1/member_preview_items?select=id&kind=eq.request&sender=eq.client&review_state=eq.'+encodeURIComponent(state)+'&id=in.('+ids.join(',')+')',{method:'DELETE',headers:{Prefer:'return=representation'}})
 return (await result.json()).map((r:{id:string})=>r.id) as string[]
}
async function detail(id:string){
 'use server'
 if(!await admin()||!validId(id))throw Error()
 const [[r],[item]]=await Promise.all([db(endpoint+'&id=eq.'+id).then(r=>r.json()),db('/rest/v1/member_preview_items?kind=eq.request&select=details,cancelled_at,cancel_reason&id=eq.'+id).then(r=>r.json())])
 if(!r||!item)return null
 const d=item.details||{}
 const answers:Answers=d.receipt?.answers||{},docs:Doc[]=Array.isArray(d.docs)?d.docs:[]
 const counseling=(docs[0]?.key??(r.body.startsWith('개인상담')?'counseling':''))==='counseling'
 const [existing]=counseling&&r.linked_case?await (await db('/rest/v1/aude_form_packets?select=signed_at&client_id=eq.'+r.client_id+'&cancelled_at=is.null&docs=cs.'+encodeURIComponent('[{"key":"session"}]')+'&limit=1')).json():[]
 return {counseling,existing:existing?(existing.signed_at?'서명 완료':'서명 대기'):'',body:<>{item.cancelled_at&&<p role="status" style={{overflowWrap:'anywhere'}}>내담자가 신청 취소 · {new Date(item.cancelled_at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}<br/>{item.cancel_reason||'사유 미입력'}</p>}{docs.some(doc=>['assessment','counseling'].includes(doc.key))&&d.receipt?<IntakeSummary docs={docs} answers={answers} label={d.selected?.label||r.body}/>:<div className="auIntake"><IntakeSummary docs={[]} answers={{}} label={r.body}/><div className="aiSection"><h4>이전 신청서</h4><dl>{[['신청 사유',d.reason],['희망 일정',d.time],['연령대',d.age]].map(([k,v])=>v&&<div key={k}><dt>{k}</dt><dd>{String(v)}</dd></div>)}</dl></div></div>}</>,state:r.state}
}
export default async function Queue({tab,request,error,page,q}:{tab?:string;request?:string;error?:string;page:number;q?:string}){
 const modes=[['all','현재 신청'],['new','신규'],['hold','보류'],['rejected','거절'],['cancelled','취소']]
 const mode=modes.find(t=>t[0]===tab)||modes[0]
 const term=(q||'').replace(/[^가-힣ㄱ-ㅎa-zA-Z0-9 -]/g,'').trim().slice(0,50)
 const url='/admin/applications?tab='+mode[0]+(term?'&q='+encodeURIComponent(term):'')
 const state=mode[0]==='all'?'in.('+encodeURIComponent('신규,확인')+')':'eq.'+encodeURIComponent(mode[1])
 const [list,one]:[Entry[],Entry[]]=await Promise.all([
 db(endpoint+'&order=sent_at.desc,id.desc&limit=51&offset='+(page-1)*50+'&state='+state+(term?'&or=(name.ilike.*'+encodeURIComponent(term)+'*,case_no.ilike.*'+encodeURIComponent(term)+'*)':'')).then(r=>r.json()),
 request&&validId(request)?db(endpoint+'&id=eq.'+request).then(r=>r.json()):[]])
 const ids=Array.from(new Set([...list,...one].map(r=>r.client_id)))
 const people=ids.length?await (await db('/rest/v1/aude_members?select=id,created_at,gender,birth_date,region,phone,email&id=in.('+ids.join(',')+')')).json():[]
 const byId=new Map<string,{created_at:string;gender:string;birth_date:string;region:string;phone:string;email:string}>(people.map((m:{id:string})=>[m.id,m]))
 const enrich=(r:Entry)=>{const m=byId.get(r.client_id);return {...r,joined:m?.created_at,gender:m?.gender,age:ageLabel(m?.birth_date),region:m?.region,birth:m?.birth_date,info:[m?.gender,m?.birth_date&&ageLabel(m.birth_date),m?.region].filter(Boolean).join(' · '),phone:m?.phone,email:m?.email}}
 return <main className={styles.directory+' requestsHome'}>
 <div className="qTop"><h1 className={styles.title}>신청 관리</h1><IntakeSettings/></div>
 <CancellationInbox/>
 <div className="queueFilters"><OfficeSegments className="memberTabs" aria-label="신청 상태">{modes.map(([v,label])=><Link key={v} href={'/admin/applications?tab='+v} aria-current={mode[0]===v?'page':undefined}>{label}{v==='new'&&<Count/>}</Link>)}</OfficeSegments><QueueSearch key={mode[0]} tab={mode[0]} term={term}/></div>
 {request&&!one.length&&<p role="alert">신청을 찾을 수 없습니다.</p>}{error&&<p role="alert">처리 상태를 다시 확인해 주세요.</p>}
 <Inbox key={url+page+(request||'')} rows={list.slice(0,50).map(enrich)} initial={one[0]&&enrich(one[0])} back={url+'&page='+page} mode={mode[0]} detailAction={detail} reviewAction={review} removeAction={remove}/>
 {(page>1||list.length>50)&&<div className="queuePages">{page>1&&<Link href={url+'&page='+(page-1)}>‹ 이전</Link>}{list.length>50&&<Link href={url+'&page='+(page+1)}>다음 ›</Link>}</div>}
 </main>
}
