import Link from 'next/link'
import {redirect} from 'next/navigation'
import {admin,validId} from '../../lib/tat'
import {supabaseAdminRequest as db} from '../../lib/supabase'
import {visible,fieldKey,type Doc,type Answers} from '../../forms/model'
import {ageLabel} from './Profile'
import {Count} from './Tabs'
import Sheet from './Sheet'
import styles from './directory.module.css'
import './queue.css'
type Entry={id:string;client_id:string;name:string;case_no:string;sent_at:string;body:string;linked_case:string|null;state:string}
async function review(id:string,member:string,form:FormData){
 'use server'
 if(!await admin()||!validId(id)||!validId(member))redirect('/admin')
 const decision=String(form.get('decision'))
 if(!['등록','거절','보류'].includes(decision))redirect('/admin/applications')
 let key
 try{
 if(decision==='등록'){const [m]=await (await db('/rest/v1/aude_members?select=withdrawn_at&id=eq.'+member)).json();if(!m||m.withdrawn_at)throw Error('탈퇴 회원');}
 const response=await db('/rest/v1/rpc/aude_review_request',{method:'POST',body:JSON.stringify({member_key:member,request_key:id,decision})})
 key=await response.json()
 }catch{redirect('/admin/applications?request='+id+'&error=decision')}
 if(decision==='등록'&&key&&validId(key))redirect('/admin/clients?client='+key)
 redirect('/admin/applications')
}
const endpoint='/rest/v1/aude_request_queue?select=*'
const stamp=(v:string)=>new Date(v).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'})
function serviceLabel(body:string){
 if(body.startsWith('개인상담'))return '개인상담'
 if(body.includes('패키지')||body.startsWith('기본 성격검사'))return '기본 성격검사 3종'
 if(body.includes('맞춤'))return '개인 맞춤형 검사'
 const test=body.split('·')[1]?.trim()
 return test&&!/상의|결정|원$|분$/.test(test)?test:'심리검사'
}
function shortStamp(value:string){
 const d=new Date(value)
 const date=d.toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'}).slice(2).replaceAll('-','.')
 return date+' '+d.toLocaleTimeString('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit'})
}
export default async function Queue({fresh,request,error,page}:{fresh:boolean;request?:string;error?:string;page:number}){
 const url='/admin/applications?tab='+(fresh?'new':'all')
 const back=url+'&page='+page
 const listPromise=db(endpoint+'&order=sent_at.desc,id.desc&limit=51&offset='+(page-1)*50+(fresh?'&state=eq.'+encodeURIComponent('신규') :'&state=not.in.('+encodeURIComponent('등록,접수,거절,취소,확정')+')')).then(res=>res.json() as Promise<Entry[]>)
 const [list,record]=await Promise.all([listPromise,request&&validId(request)?db(endpoint+'&id=eq.'+request).then(res=>res.json()):[]])
 const r=record[0] as Entry|undefined
 const [records,members]=r?await Promise.all([
 db('/rest/v1/member_preview_items?select=details&id=eq.'+r.id+'&client_id=eq.'+r.client_id).then(res=>res.json()),
 db('/rest/v1/aude_members?select=gender,birth_date,region,phone,email&id=eq.'+r.client_id).then(res=>res.json())
 ]):[[],[]]
 const member=members[0],legacy=records[0]?.details
 const answers:Answers=legacy?.receipt?.answers||{}
 const docs:Doc[]=Array.isArray(legacy?.docs)?legacy.docs:[]
 const fields=docs.filter(d=>['counseling','assessment'].includes(d.key)).flatMap(d=>
 visible(d,answers).flatMap(f=>{
 const key=fieldKey(d,f),values=answers[key]?.filter(v=>v.trim())
 if(!values?.length||['안내문','제목','동의','이미지'].includes(f.type))return []
 return [{key,label:f.label,file:f.type==='파일',values}]
 }))
 return <main className={styles.directory}>
 <h1 className={styles.title}>신청 관리</h1><nav className="memberTabs"><Link href="/admin/applications" aria-current={!fresh?"page":undefined}>현재 신청</Link><Link href="/admin/applications?tab=new" aria-current={fresh?"page":undefined}>신규 신청 <Count/></Link></nav>
 {request&&!r&&<p role="alert">신청을 찾을 수 없습니다.</p>}<div className="intakeList compactRequests">
 {list.slice(0,50).map(row=><Link key={row.id} scroll={false} href={back+'&request='+row.id}>
 <span><strong>{row.name}</strong><small>{row.case_no}</small></span><span className="requestKind" data-test={!row.body.startsWith('개인상담')}>{serviceLabel(row.body)}</span><time dateTime={row.sent_at}>{shortStamp(row.sent_at)}</time><em data-state={row.state}>{row.state}</em>
 </Link>)}
 {!list.length&&<p>{fresh?'신규 신청 없음':'처리할 신청이 없습니다.'}</p>}
 </div>{(page>1||list.length>50)&&<div className="queuePages">{page>1&&<Link href={url+'&page='+(page-1)}>‹ 이전</Link>}{list.length>50&&<Link href={url+'&page='+(page+1)}>다음 ›</Link>}</div>}
 {r&&<Sheet requestId={r.state==='신규'?r.id:undefined} key={r.id} back={back} title={r.name+' · '+(r.body.startsWith('개인상담')?'개인상담':'심리검사')}>
 <div className="queueBody">
 <section style={{paddingBottom:22,borderBottom:'1px solid #e5eaf1'}}>
 <h2 style={{margin:'0 0 14px'}}>기본정보</h2>
 <strong>{r.name}</strong> <Link style={{fontSize:13,color:'#506785'}} href={'/admin/members?member='+r.client_id}>{r.case_no} ↗</Link>
 <div style={{lineHeight:1.8,fontSize:14,marginTop:6}}>
 <div>{[member?.gender,member?.birth_date?ageLabel(member.birth_date):legacy?.age,member?.region].filter(Boolean).join(' · ')}</div>
 <div>{[member?.phone,member?.email].filter(Boolean).join(' · ')}</div>
 <div style={{color:'#58687e'}}>{stamp(r.sent_at)} 신청</div>
 </div></section>
 <h2 style={{margin:'22px 0 0'}}>신청서 작성 내용</h2>
 <div className="requestSummary">
 <div><small>신청 항목</small><p>{legacy?.selected?.label||r.body}</p></div>
 {fields.length?fields.map(f=><div key={f.key}><small>{f.label}</small><p>{f.file?
 (/^data:(application\/pdf|image\/(jpeg|png));base64,/.test(f.values[0])?<a download="첨부파일" href={f.values[0]}>첨부파일 저장</a>:'첨부파일 있음')
 :f.values.join(' · ')}</p></div>):<>
 {legacy?.time&&<div><small>희망 일정</small><p>{legacy.time}</p></div>}
 {legacy?.reason&&<div><small>신청 이유</small><p>{legacy.reason}</p></div>}
 </>}
 </div>
 {error==='decision'&&<p role="alert">처리 상태가 바뀌었습니다. 신청 내역을 확인해 주세요.</p>}</div>
 <form action={review.bind(null,r.id,r.client_id)}><Link href={'/admin/messages?member='+r.client_id}>1:1 대화</Link>
 {['등록','접수'].includes(r.state)?<Link href={r.linked_case?'/admin/clients?client='+r.linked_case:'/admin/members?member='+r.client_id}>기록 보기 ↗</Link>:<>
 <button name="decision" value="보류" disabled={r.state==='보류'}>보류</button><button name="decision" value="거절" disabled={r.state==='거절'}>거절</button>
 <button name="decision" value="등록">{r.linked_case?'추가 신청 접수':'내담자 등록'}</button></>}
 </form></Sheet>}
 </main>
}
