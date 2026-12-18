'use client'
import {listen} from '../../room/signal'
import Room from '../../room/Room'
import {useState,useEffect} from 'react'
import Link from 'next/link'
import {useRouter} from 'next/navigation'
type Thread={id:string;name:string;case_no:string;last_body:string;updated_at:string;unread:number;linked_case:string}
export default function Threads({selected}:{selected?:string}){
 const [list,set]=useState<Thread[]>(),[error,warn]=useState(false),[draft,dirty]=useState(false),[q,search]=useState('')
 const router=useRouter()
 useEffect(()=>{
 let live=true, pending=false,again=false,topic=""
 let disconnect:(()=>void)|undefined
 const controller=new AbortController()
 async function refresh(){
 if(!live||document.hidden)return
 if(pending){again=true;return}
 pending=true
 try{const r=await fetch('/api/admin/threads',{cache:'no-store',signal:controller.signal});if(r.status===401){set([]);router.replace('/admin');return}
 if(!r.ok)throw Error()
 const rows=await r.json()
 if(live){
  set(rows);warn(false)
  window.dispatchEvent(new Event('aude:chatCount'))
  const signal=r.headers.get('X-Room-Signal')
  if(signal&&topic!==signal){disconnect?.();topic=signal;disconnect=listen(signal,refresh)}
 }}catch{if(live)warn(true)}finally{pending=false;if(again){again=false;void refresh()}}}
 refresh()
 const timer=setInterval(refresh,10000)
 document.addEventListener('visibilitychange',refresh)
 window.addEventListener('focus',refresh)
 return()=>{live=false;disconnect?.();document.removeEventListener("visibilitychange",refresh);controller.abort();clearInterval(timer);window.removeEventListener('focus',refresh)}
 },[router])
 const needle=q.trim().toLowerCase()
 const active=list?.find(t=>t.id===selected)
 return <main className="threadPage" data-office-dirty={draft}>
 <h1>메시지</h1>{error&&<p role="alert">대화 목록을 다시 연결하고 있어요.</p>}
 <div className="threadGrid" data-open={!!active}>
 <aside><input type="search" value={q} onChange={e=>search(e.target.value)} placeholder="이름, 사례번호 검색" aria-label="대화 찾기"/>
 {list?.filter(t=>(t.name+t.case_no).toLowerCase().includes(needle)).map(t=><Link key={t.id} aria-current={active===t?'page':undefined} prefetch={false} href={'/admin/messages?member='+t.id} onClick={e=>{if(draft&&!confirm('작성 중인 메시지를 지울까요?'))e.preventDefault()}}>
 <strong>{t.name}</strong> <small>{t.case_no}</small>{t.unread>0&&<b>{t.unread}</b>}<span>{t.last_body||'대화 시작하기'}</span></Link>)}
 {!list?.length&&<p>{list?'신청한 회원이 없습니다.':'불러오는 중…'}</p>}</aside>
 <section className="memberPreview">{active?<><div className="threadTitle"><Link href="/admin/messages" aria-label="대화 목록" className="threadBack" onClick={e=>{if(draft&&!confirm('작성 중인 메시지를 지울까요?'))e.preventDefault()}}>←</Link><strong>{active.name}</strong></div>
 <div className="memberDesk"><div id="conversation"><Room key={active.id} memberId={active.id} clientId={active.id} onDirty={dirty}/></div></div></>:<p>대화를 선택해 주세요.</p>}</section></div></main>
}
