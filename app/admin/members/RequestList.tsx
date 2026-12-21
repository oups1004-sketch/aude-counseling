'use client'
import {useEffect,useRef,useState,type ReactNode} from 'react'
import {useRouter} from 'next/navigation'
import Link from 'next/link'
import {useFormStatus} from 'react-dom'
import {MessagesSquare} from 'lucide-react'
import ScrollList from '../ScrollList'
type Row={counseling?:boolean;existing?:string;joined?:string;gender?:string;age:string;region?:string;birth?:string;id:string;client_id:string;linked_case:string|null;name:string;case_no:string;state:string;body:string;sent_at:string;info:string;phone?:string;email?:string}
type Detail={state:string;body:ReactNode;counseling:boolean;existing:string}
function Registration({row,busy}:{row:Row;busy:boolean}){
 const ref=useRef<HTMLDialogElement>(null)
 const {pending}=useFormStatus()
 const action=row.linked_case?'추가 접수':'내담자 등록'
 return <>
 <button type="button" className="admissionStart" disabled={busy||pending} onClick={()=>ref.current?.showModal()}>{action}</button>
 <dialog className="admissionConfirm" ref={ref} aria-label={action} onClick={e=>e.stopPropagation()} onCancel={e=>{e.stopPropagation();if(pending)e.preventDefault()}}>
 <h3>{action}</h3>
 <p><strong>{row.name}</strong> 님{row.linked_case?'의 신청을 추가로 접수할까요?':'을 내담자로 등록할까요?'}</p>
 {row.counseling&&(row.existing?<div>개인심리상담 동의서 · {row.existing}</div>:<label><input type="checkbox" defaultChecked name="issueSession" value="yes"/>개인심리상담 동의서 보내기</label>)}
 <div className="admissionButtons"><button type="button" disabled={pending} onClick={()=>ref.current?.close()}>취소</button>
 <button name="decision" value="등록" disabled={busy||pending}>{pending?'처리 중…':row.linked_case?'접수하기':'등록하기'}</button></div>
 </dialog></>
}
const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'})
const day=(s?:string)=>s?fmt.format(new Date(s)).replaceAll('-','.'):'—'
const headings=['이름','성별','나이','거주지역','신청 항목','가입일자','신청일자']
const when=(s:string)=>new Date(s).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})
function Decision({value,label,busy}:{value:string;label:string;busy:boolean}){
 const {pending}=useFormStatus()
 return <button disabled={busy||pending} name="decision" value={value}>{label}</button>
}
export default function Inbox({rows,initial,mode,back,detailAction,reviewAction,removeAction}:{rows:Row[];initial?:Row;mode:string;back:string;detailAction:(id:string)=>Promise<Detail|null>;reviewAction:(id:string,m:string,f:FormData)=>Promise<void>;removeAction:(ids:string[],state:string)=>Promise<string[]>}){
 const dialog=useRef<HTMLDialogElement>(null),seq=useRef(0),router=useRouter()
 const [current,select]=useState<Row>(),[body,show]=useState<ReactNode>(),[ready,setReady]=useState(false),[seen,mark]=useState<string[]>([])
 const [editing,edit]=useState(false),[checked,check]=useState<string[]>([]),[busy,lock]=useState(false),[deleted,drop]=useState<string[]>([])
 const cache=useRef<{id:string;at:number;d:Detail}|undefined>(undefined)
 const state=mode==='hold'?'보류':mode==='rejected'?'거절':''
 const list=rows.filter(r=>!deleted.includes(r.id)&&!(mode==='new'&&seen.includes(r.id)))
 async function open(r:Row){
  const token=++seq.current
  select(r);show(null);setReady(false);dialog.current?.showModal()
  try{
   const hit=cache.current
   const d=hit?.id===r.id&&Date.now()-hit.at<10000?hit.d:await detailAction(r.id)
   if(token!==seq.current)return
   if(!d)throw Error()
   cache.current={id:r.id,at:Date.now(),d}
   select({...r,state:d.state,counseling:d.counseling,existing:d.existing});show(d.body);setReady(true)
   if(d.state==='신규'&&!seen.includes(r.id)){
    const res=await fetch('/api/admin/member-applications',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:r.id}),keepalive:true})
    if(res.ok){mark(ids=>ids.concat(r.id));window.dispatchEvent(new Event('aude:review'))}
   }
  }catch{if(token===seq.current)show(<button onClick={()=>open(r)}>다시 불러오기</button>)}
 }
 useEffect(()=>{if(initial)void open(initial)},[initial?.id])
 function close(){seq.current++;dialog.current?.close();select(undefined);if(initial)router.replace(back,{scroll:false})}
 async function erase(ids:string[],stage:string){
  if(!ids.length||busy||!confirm('신청서 '+ids.length+'건을 삭제할까요? 신청 내용과 해당 동의 기록은 복구할 수 없습니다. 회원 계정과 상담 기록은 유지됩니다.'))return
  lock(true)
  try{
   const done=await removeAction(ids,stage)
   drop(old=>old.concat(done));check([]);edit(false);cache.current=undefined
   if(current)close()
   if(done.length!==ids.length)alert('상태가 변경된 신청은 삭제하지 않았습니다.')
   router.refresh()
  }catch{alert('삭제하지 못했습니다. 목록을 다시 확인해 주세요.')}finally{lock(false)}
 }
 return <>
 {state&&<div className="qEdit">{editing&&<><button onClick={()=>check(checked.length===list.length?[]:list.map(r=>r.id))}>{checked.length===list.length?'선택 해제':'현재 페이지 전체 선택'}</button><button disabled={busy||!checked.length} onClick={()=>erase(checked,state)}>선택 삭제 {checked.length}</button></>}<button onClick={()=>{edit(!editing);check([])}}>{editing?'완료':'목록 편집'}</button></div>}
 <ScrollList reserve={75}><div className="qRows qRegister" data-delete={!!state&&!editing}><div className="qColumns">{headings.map(v=><span key={v}>{v}</span>)}</div>{list.map(r=><div className="qRow" key={r.id}>
 <button className="qOpen" aria-pressed={editing?checked.includes(r.id):undefined} onClick={()=>editing?check(checked.includes(r.id)?checked.filter(x=>x!==r.id):checked.concat(r.id)):open(r)}>
 <span><strong>{r.name}</strong>{!seen.includes(r.id)&&r.state==='신규'&&<i aria-label="신규" title="신규"/>}<small>{r.case_no}</small></span>
 <span>{r.gender||'—'}</span><span>{r.age}</span><span>{r.region||'—'}</span>
 <span>{r.body}</span><span><em>가입 </em>{day(r.joined)}</span><span><em>신청 </em>{day(r.sent_at)}</span></button>
 {state&&!editing&&<button disabled={busy} onClick={()=>erase([r.id],state)}>삭제</button>}</div>)}
 {!list.length&&<p>표시할 신청이 없어요.</p>}</div></ScrollList>
 <dialog ref={dialog} className="requestSheet" aria-label="신청 상세" onCancel={e=>{e.preventDefault();if(!busy)close()}} onClick={e=>{if(!busy&&e.clientX<e.currentTarget.getBoundingClientRect().left)close()}}>
 <header><strong>{current?.name}　{current?.case_no}</strong><button disabled={busy} aria-label="닫기" onClick={close}>×</button></header>
 {current&&<><div className="queueBody" key={current.id}><dl className="qProfile">{[['성별',current.gender],['나이',current.age],['생년월일',current.birth],['거주지역',current.region],['휴대전화',current.phone?.replace(/^(\d{3})(\d{3,4})(\d{4})$/,'$1-$2-$3')],['이메일',current.email],['가입일자',day(current.joined)],['신청일시',when(current.sent_at)]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v||'—'}</dd></div>)}</dl>
 {body||<p role="status">신청서 불러오는 중…</p>}</div>
 <form action={reviewAction.bind(null,current.id,current.client_id)} onSubmit={e=>{if((e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='거절'&&!confirm('거절로 이동할까요?'))e.preventDefault()}}>
 <Link className="qChat" prefetch={false} href={'/admin/messages?member='+current.client_id}><MessagesSquare size={18} aria-hidden="true"/>대화</Link>
 {ready&&current.state!=='취소'&&(['등록','접수','확정'].includes(current.state)?<Link href={'/admin/clients?client='+current.linked_case}>기록 보기</Link>:<>
 {['거절','보류'].includes(current.state)&&<><button type="button" disabled={busy} onClick={()=>erase([current.id],current.state)}>삭제</button><Decision value="복귀" label="복귀" busy={busy}/></>}
 {['거절','보류'].filter(v=>v!==current.state).map(v=><Decision busy={busy} key={v} value={v} label={v}/>)}<Registration key={current.id} row={current} busy={busy}/></>)}
 </form></>}
 </dialog></>
}
