'use client'
import {useEffect,useState,useRef,useMemo} from 'react'
import {Preview} from './Preview'
import {Send,Wallet} from 'lucide-react'
import AlertTemplates from './AlertTemplates'
import type {Template} from './templates'
import {alerts,ordered} from '../../lib/alert-ids'
import {fields,usable} from './fields'
type Member={preview?:boolean;name:string;phone:string;case_no:string;linked_case?:string;slots:string[]}
type Row={groupId?:string;messageId?:string;date:string;to:string;type:string;code:string;manual:boolean;template?:string;detail?:string;reason?:string;replacement?:boolean}
const modes=['ata','sms']
const names=['알림톡','문자']
const digits=(s:string)=>s.replace(/\D/g,'')
async function request(view:string,body?:unknown){
 try{return await (await fetch('/api/admin/dispatch?view='+view,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'})).json()}catch{return {error:'연결 오류 · 발송 내역을 확인해 주세요.'}}
}
export default function Dispatch(){
 const [items,setItems]=useState<Template[]>([])
 const [error,setError]=useState('')
 const [loading,setLoading]=useState(true)
 const [membersLoading,setMembersLoading]=useState(true)
 useEffect(()=>{
  let live=true
  request('templates').then(d=>{
   if(!live)return
   setItems(d.items||[])
   setError(d.error||'')
   setLoading(false)
  })
  return ()=>{live=false}
 },[])
 const [tab,T]=useState(0),[mode,M]=useState(0),[q,Q]=useState(''),[who,W]=useState<Member>(),[members,L]=useState<Member[]>([])
 const [id,I]=useState(''),[values,V]=useState<Record<string,string>>({}),[text,X]=useState(''),[fallback,F]=useState(false)
 const [cash,C]=useState('조회 중'),[rows,R]=useState<Row[]>([]),[note,N]=useState(''),[history,H]=useState(''),[busy,B]=useState(false)
 const picker=useRef<HTMLDialogElement>(null)
 const [term,S]=useState('')
 const found=members.filter(m=>m.phone&&[m.name,m.case_no,digits(m.phone)].some(v=>v?.toLowerCase().includes(term.trim().toLowerCase().replace(/^(010)[ -]/,'$1').replace(/^(010\d{4})-/,'$1'))))
 function select(m?:Member){W(m);Q(m?'':digits(term));V(m?{이름:m.name}:{});N('');picker.current?.close()}
 const lock=useRef(false)
 const list=ordered(items.filter(usable)),t=list.find(a=>a.templateId===id),keys=fields(t)
 const to=digits(who?.phone||q),valid=!!(who||/^[0-9 -]+$/.test(q))&&/^010\d{8}$/.test(to)
 const finalValues=Object.fromEntries(Object.entries(values).map(([k,v])=>[k, /일시/.test(k)?v.replace(/^(\d+)-(\d+)-(\d+)T/,'$1년 $2월 $3일 '):v]))
 const preview=mode?text:t?.content?.replace(/#\{([^}]+)\}/g,(x,k)=>finalValues[k]?.trim()||x)||''
 const long=Array.from(text).reduce((n,ch)=>n+(ch.charCodeAt(0)<128?1:2),0)>90
 const ready=valid&&(mode?!!text.trim()&&text.length<=(1000):!!t&&keys.every(k=>values[k]?.trim()))
 function balance(){request('balance').then(d=>C(typeof d.balance==='number'?d.balance.toLocaleString('ko-KR')+'원':d.error||'조회 불가'))}
 useEffect(()=>{balance();request('members').then(d=>{setMembersLoading(false);if(Array.isArray(d.members))L(d.members);else N('회원 조회 실패 · 번호를 직접 입력해 주세요.')})},[])
 const [revision,refresh]=useState(0)
 const [result,report]=useState('')
 async function retry(row:Row){
  if(lock.current||!confirm('•••• '+row.to+' 번호로 기존 내용을 다시 보낼까요?\n유료 1건 · 알림톡은 문자 대체 없이 발송합니다.\n 이전 안내가 아직 유효한지 확인해 주세요.'))return
  lock.current=true;B(true);report('최신 상태 확인 중…')
  try{
   const r=await request('retry',{groupId:row.groupId,messageId:row.messageId})
   report(r.accepted?'재발송을 접수했어요. 새 내역에서 결과를 확인해 주세요.':r.error||'발송 결과를 확인해 주세요.')
   refresh(n=>n+1);balance()
  }finally{lock.current=false;B(false)}
 }
 useEffect(()=>{if(tab!==2)return
 let live=true
 R([])
 H('조회 중')
 async function load(){
  let cursor=''
  const seen=new Set<string>()
  while(live){
   const d=await request('history&cursor='+encodeURIComponent(cursor))
   if(!live)return
   if(!Array.isArray(d.rows)||seen.has(d.nextKey)){
    H(cursor?'이전 내역 조회가 중단되어 불러온 내역만 검색합니다.':d.error||'조회 실패')
    return
   }
   R(prev=>prev.concat(d.rows))
   if(!d.nextKey){
    H(d.nextKey===undefined&&d.rows.length>=50?'중계 서버 업데이트 전까지 최근 50건만 검색됩니다.':'')
    return
   }
   H('이전 내역을 불러오는 중…')
   cursor=d.nextKey
   seen.add(cursor)
  }
 }
 void load()
 return ()=>{live=false}
 },[tab,revision])
 function choose(key:string){I(key);M(0);T(0);F(false);V(who?{이름:who.name}:{});N('')}
 async function send(){
 if(!ready||lock.current||!confirm([who?.preview?'테스트 회원 · 실제 번호로 발송됩니다.':'',who?.name||'',to,names[mode],preview,fallback&&!mode?'실패 시 문자 대체발송':'','유료 메시지 1건을 발송할까요?'].filter(Boolean).join('\n\n')))return
 lock.current=true;B(true);N('')
 const d=await request('send',{mode:modes[mode],to,id,text,values:finalValues,fallback})
 if(d.accepted){X('');Q('');W(undefined);choose('');balance();N('발송 요청을 접수했습니다. 최종 결과는 발송 내역에서 확인해 주세요.')}
 else N(d.error||'발송 내역을 확인해 주세요.')
 B(false);lock.current=false
 }
 const tabs=<div className="dispatchTabs">{['메시지 발송','템플릿 관리','발송 내역'].map((v,i)=><button disabled={busy} key={v} aria-pressed={tab===i} onClick={()=>T(i)}>{v}</button>)}</div>
 return <main className="audeAlerts" data-office-busy={busy}>
 <header><h1>발송 관리</h1><span><Wallet size={16}/> 솔라피 잔액 <b>{cash}</b></span></header>
 {tab!==2&&tabs}
 {tab===1?loading?<p role="status">템플릿 조회 중…</p>:<>{error&&<p role="alert">{error}</p>}<AlertTemplates items={items} choose={choose}/></>:tab===2?<History retry={retry} busy={busy} tabs={<>{tabs}<button type="button" disabled={busy} onClick={()=>{report('');refresh(n=>n+1);balance()}}>상태 확인</button><span role="status">{result}</span></>} notice={history} rows={rows} items={items}/>:<div className="compose">
 <fieldset disabled={busy}>
 <label>받는 사람<button type="button" className="receiver" onClick={()=>{S('');picker.current?.showModal()}}>{who?(who.preview?'[테스트] ':'')+who.name+' · '+who.phone:q||'회원 검색 또는 번호 직접 입력'} <span>⌄</span></button></label>
 <dialog ref={picker} className="receiverDialog" aria-label="받는 사람 선택">
 <header><strong>받는 사람 선택</strong><button aria-label="닫기" onClick={()=>picker.current?.close()}>×</button></header>
 <input autoFocus type="search" aria-label="받는 사람 검색" placeholder="이름, 사례번호 또는 010 번호 입력" value={term} onChange={e=>S(e.target.value)}/>
 <div className="peopleChoices">
 {/^[0-9 -]+$/.test(term)&&/^010\d{8}$/.test(digits(term))&&<button type="button" onClick={()=>select()}><strong>{term}</strong><span>이 번호로 직접 발송 준비</span></button>}
 {found.map((m,i)=><button key={i} onClick={()=>select(m)}><strong>{m.name}</strong><small>{m.preview?'테스트 회원':m.linked_case?'내담자':'회원'} {m.case_no}</small><span>•••• {digits(m.phone).slice(-4)}</span></button>)}
 {membersLoading?<p role="status">회원 조회 중…</p>:!found.length&&!/^010\d{8}$/.test(digits(term))&&<p>미등록 번호는 010으로 시작하는 11자리를 입력해 주세요.</p>}</div>
 </dialog>
 <div className="sendModes">{names.map((v,i)=><button key={i} aria-pressed={mode===i} onClick={()=>{M(i);N('');F(false)}}>{v}</button>)}</div>
 {!mode?<>{error&&<p role="alert">{error}</p>}<label>알림톡 템플릿<select value={id} onChange={e=>choose(e.target.value)}><option value="">{loading?'템플릿 조회 중…':'승인된 템플릿 선택'}</option>{list.map(a=><option key={a.templateId} value={a.templateId}>{a.name}</option>)}</select></label>
 {keys.map(k=><div key={k}><label>{({변경전일시:'변경 전 일시',변경후일시:'변경 후 일시',예약일시:'예약 일시',상담일시:'상담 일시',상담방식:'상담 방식',진행방식:'진행 방식',신청항목:'신청 항목'} as Record<string,string>)[k.replace(/\s/g,'')]||k}
 <input type={/일시/.test(k)?'datetime-local':'text'} maxLength={120} value={values[k]||''} onChange={e=>V({...values,[k]:e.target.value})}/></label>
 {/일시/.test(k)&&!!who?.slots?.length&&<select className="loadSlot" aria-label={k+' 예약 불러오기'} value="" onChange={e=>V({...values,[k]:e.target.value})}><option value="">등록된 예약에서 불러오기</option>{who.slots.map((slot,i)=><option key={i} value={slot}>{slot.replace('T',' ')}</option>)}</select>}</div>)}
 <label><input type="checkbox" checked={fallback} onChange={e=>F(e.target.checked)}/> 실패 시 문자 대체발송</label></>:<>
 <label>내용<textarea rows={7} maxLength={1000} placeholder="안내할 내용을 입력해 주세요." value={text} onChange={e=>X(e.target.value)}/></label>
 <small><span role="status" className="smsKind" data-long={long}>{long?'장문 LMS':'단문 SMS'}</span> {text.length}자 · 070-4507-1330</small></>}
 <button className="sendBlue" disabled={!ready} onClick={send}><Send size={16}/> {busy?'접수 중…':'발송 전 확인'}</button>
 <div role="status">{note}</div></fieldset>
 <div><Preview t={t} values={finalValues} sms={!!mode} text={text} fallback={fallback}/></div>
 </div>}
 </main>
}

function History({tabs,notice,rows,items,retry,busy}:{retry:(row:Row)=>void;busy:boolean;tabs:React.ReactNode;notice:string;rows:Row[],items:Template[]}){
 const [term,search]=useState(''),[channel,filter]=useState(''),[status,setStatus]=useState('')
 const [page,setPage]=useState(0)
 const bar=useRef<HTMLDivElement>(null)
 const entries=useMemo(()=>{
 const labels=new Map(items.map(t=>[t.templateId,t.name]))
 return rows.map(r=>{
  const kind=['SMS','LMS','MMS'].includes(r.type)?'문자':['ATA','CTA','CTI'].includes(r.type)?'알림톡':r.type||'기타'
  const label=labels.get(r.template||'')
  const code=String(r.code||'')
  const state=code==='4000'?'완료':code==='2000'?'대기':code==='3000'?'발송 중':/^[123]\d{3}$/.test(code)?'실패':'확인 중'
  const body=r.template===alerts.otp.id?'':r.detail||''
  return {r,kind,label,state,body,index:[label,body,r.to].join(' ').normalize('NFKC').toLowerCase()}
 })
 },[rows,items])
 const states=Array.from(new Set(entries.map(e=>e.state)))
 const query=term.normalize('NFKC').trim().toLowerCase()
 const phone=/^[•*0-9 ()+-]+$/.test(query)?digits(query):''
 const suffix=phone.length===4||/^010\d{8}$/.test(phone)?phone.slice(-4):''
 const found=entries.filter(({r,kind,state,index})=>(!channel||kind===channel)&&(!status||state===status)&&
  (index.includes(query)||!!suffix&&digits(String(r.to)).endsWith(suffix)))
 const pages=Math.ceil(found.length/50)
 function move(n:number){
  setPage(n)
  bar.current?.parentElement?.scrollIntoView({block:'start'})
 }
 return <section className="historyPanel">
 <div className="historyBar" ref={bar}>{tabs}
 <div className="historyTools" onChange={()=>setPage(0)}>
 <input type="search" aria-label="발송 내역 검색" placeholder="본문, 템플릿명, 번호 끝 4자리" value={term} onChange={e=>search(e.target.value)}/>
 <select aria-label="발송 유형" value={channel} onChange={e=>filter(e.target.value)}><option value="">전체 유형</option><option>알림톡</option><option>문자</option></select>
 <select aria-label="발송 상태" value={status} onChange={e=>setStatus(e.target.value)}><option value="">전체 상태</option>{states.map(s=><option key={s}>{s}</option>)}</select>
 </div>
 {notice&&<small role="status">{notice}</small>}
 </div>
 {(channel||status||term)&&<button className="clearHistory" onClick={()=>{search('');filter('');setStatus('');setPage(0)}}>검색 초기화</button>}
 {!notice&&!found.length&&<p>{rows.length?'검색 결과가 없습니다.':'발송 내역이 없습니다.'}</p>}
 {found.slice(page*50,page*50+50).map(({r,kind,label,state,body},i)=><details key={[page,r.date,r.to,r.code,i].join('-')}>
 <summary className="logLine"><small>{new Date(r.date).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})}</small>
 <em data-kind={kind}>{kind}</em><span>•••• {r.to}</span><strong>{label||body||'본문 미제공'}</strong>
 <small>{r.replacement?'대체발송':r.manual?'직접':'—'}</small><b data-state={state}>{state}</b></summary>
 <article><small>{r.type} · {r.reason||r.code}</small><p>{body||'인증 정보 보호 또는 본문 미제공'}</p>
 {(state==='대기'||state==='실패')&&body&&(r.type==='ATA'||r.manual)&&!r.replacement&&r.template!==alerts.otp.id&&['ATA','SMS','LMS'].includes(r.type)&&
 (r.groupId&&r.messageId?<button type="button" disabled={busy} style={{borderRadius:8,padding:'8px 16px',background:'#2559aa',color:'white'}} onClick={()=>retry(r)}>재발송</button>:<small>재발송하려면 중계 서버 업데이트가 필요합니다.</small>)}
 </article>
 </details>)}
 {pages>1&&<div className="logPages">
 <button disabled={!page} onClick={()=>move(page-1)}>이전</button>
 <span>{page+1} / {pages}</span>
 <button disabled={page+1>=pages} onClick={()=>move(page+1)}>다음</button>
 </div>}
 </section>
}
