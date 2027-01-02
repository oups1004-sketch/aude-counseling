'use client';
import ExamMeet from './ExamMeet'

import { officeFetch } from "../officeData";
import Link from 'next/link';
import { useEffect,useState } from 'react';
import { tatCards } from '../../lib/tat-cards';
import type { TatRow } from '../../lib/tat';
import TatRecordEditor from './TatRecordEditor';
import dynamic from 'next/dynamic'
import {BookOpen,Shapes} from 'lucide-react'
const RorschachRecords=dynamic(()=>import('./RorschachRecords'),{loading:()=> <p role='status'>검사실을 여는 중…</p>})
import TatAssetUpload from './TatAssetUpload';
import CardViewport from '../../test-room/CardViewport';
import '../../test-room/tat.css';
import './clinical.css';
type Client={id:string;name:string;clientCode:string};
async function api(path:string,method='GET',body?:unknown){const r=await officeFetch(path,{method,cache:'no-store',...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok)throw new Error(d.error||'요청을 처리하지 못했습니다.');return d;}
export default function ProjectiveTests({onDirty}:{onDirty:(dirty:boolean)=>void}){
 const [available,setAvailable]=useState<string[]>([]);const [clients,setClients]=useState<Client[]>([]);const [clientId,setClientId]=useState('');const [order,setOrder]=useState<string[]>([]);const [sessions,setSessions]=useState<TatRow[]>([]);const [session,setSession]=useState<TatRow|null>(null);const [testType,setTestType]=useState<'tat'|'rorschach'|null>(null);const [code,setCode]=useState('');const [recordsDirty,setRecordsDirty]=useState(false);const [error,setError]=useState('');const [notice,setNotice]=useState('');const [busy,setBusy]=useState(false);const [loading,setLoading]=useState(true);const [drag,setDrag]=useState<number|null>(null);
 useEffect(()=>{
  const q=new URLSearchParams(location.search),type=q.get('type')
  setClientId(q.get('client')||'')
  if(type==='tat'||type==='rorschach')setTestType(type)
  else setLoading(false)
 },[])
 useEffect(()=>{
  if(!testType)return
  let cancelled=false
  const tat=testType==='tat'
  setLoading(true);setError('')
  Promise.all([api('/api/admin/clients'),tat?api('/api/admin/tat'):[],tat?api('/api/admin/tat-assets'):[]])
   .then(([c,rows,assets])=>{
    if(cancelled)return
    setClients(c);setSessions(rows);setAvailable(assets)
    const id=new URLSearchParams(location.search).get('record')
    if(tat&&id)setSession(rows.find((r:TatRow)=>r.id===id)||null)
   }).catch(e=>{if(!cancelled)setError(e.message)}).finally(()=>{if(!cancelled)setLoading(false)})
  return()=>{cancelled=true}
 },[testType])
 useEffect(()=>{
  if(!session||session.data.endedAt||busy||Date.parse(session.data.expiresAt)<=Date.now())return
  let stopped=false,timer:ReturnType<typeof setTimeout>|undefined
  const current=session
  async function poll(){
   timer=undefined
   try{
    const next=await api('/api/admin/tat?id='+current.id)
    if(stopped)return
    setSession(old=>old===current&&(JSON.stringify(old)!==JSON.stringify(next)||Date.parse(next.data.expiresAt)<=Date.now())?next:old);setError(e=>e==='연결을 확인하고 있어요.'?'':e)
    if(next.data.endedAt||Date.parse(next.data.expiresAt)<=Date.now())return
   }catch{if(!stopped)setError('연결을 확인하고 있어요.')}
   if(!stopped)timer=setTimeout(poll,2000)
  }
  const online=()=>{if(timer){clearTimeout(timer);void poll()}}
  window.addEventListener('online',online)
  timer=setTimeout(poll,2000)
  return()=>{stopped=true;clearTimeout(timer);window.removeEventListener('online',online)}
 },[session,busy])
 async function act(action:string,extra:object={}){if(!session||busy)return;setBusy(true);setError('');try{const s=await api('/api/admin/tat','PATCH',{id:session.id,action,...extra});setSession(s);if(s.code)setCode(s.code);if(action==='note')setNotice('관찰 메모를 저장했습니다.');if(action==='end')setNotice('검사를 종료했습니다. 내담자 화면에서도 종료됩니다.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(!session||busy||session.data.endedAt||Date.parse(session.data.expiresAt)<=Date.now()||(e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,[contenteditable]')))return;const next=e.key==='ArrowRight'?session.data.index+1:e.key==='ArrowLeft'?session.data.index-1:-1;if(next>=0&&next<session.data.order.length){e.preventDefault();void act('present',{index:next,hidden:false});}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[session,busy]);
 async function create(){setBusy(true);setError('');setNotice('');try{const s=await api('/api/admin/tat','POST',{clientId,order});setSession(s);setCode(s.code);setRecordsDirty(false);setSessions(x=>[s,...x]);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 function choose(card:string){setOrder(x=>x.includes(card)?x.filter(c=>c!==card):[...x,card]);}
 function move(from:number,to:number){if(to<0||to>=order.length)return;setOrder(x=>{const a=[...x];a.splice(to,0,a.splice(from,1)[0]);return a;});}
 async function copy(text:string){try{await navigator.clipboard.writeText(text);setNotice('복사했습니다.');}catch{setError('복사하지 못했습니다. 표시된 내용을 직접 복사해 주세요.');}}
 useEffect(()=>{onDirty(recordsDirty||busy);return()=>onDirty(false);},[recordsDirty,busy,onDirty]);
 const d=session?.data;const active=!!d&&!d.endedAt&&Date.parse(d.expiresAt)>Date.now();const invite=session?`${typeof location==='undefined'?'':location.origin}/test-room?id=${session.id}`:'';
 return <div className="tatPage" onClickCapture={e=>{const link=(e.target as HTMLElement).closest("a");if(recordsDirty&&link&&link.target!=="_blank"&&!confirm("저장하지 않은 도판 기록을 버리고 이동할까요?")){e.preventDefault();e.stopPropagation();}}}>
 <section className="adminDashboard workspacePage"><div className="tatHero"><div><h1>{testType==='tat'?'TAT':testType==='rorschach'?'로르샤흐':'검사 선택'}</h1></div>{testType?<button onClick={()=>{if(busy||(recordsDirty&&!confirm('저장하지 않은 검사 기록을 버릴까요?')))return;const url=new URL(location.href);url.searchParams.delete('record');url.searchParams.delete('type');history.replaceState(history.state,'',url);setSession(null);setCode('');setRecordsDirty(false);setLoading(false);setTestType(null);}}>검사 선택</button>:null}</div>
 {error&&<p className="tatError" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 {loading?<p>검사 공간을 불러오는 중…</p>:!testType&&!session?<div className="assessmentChooser"><button onClick={()=>{setLoading(true);setTestType('tat')}}><BookOpen size={25}/><small>주제통각검사</small><strong>TAT</strong><span>도판 제시 · 내담자 접속 · 반응 기록</span><span className="assessmentCardAction">검사 준비 <b aria-hidden="true">→</b></span></button><button onClick={()=>{setLoading(true);setTestType('rorschach')}}><Shapes size={25}/><small>로르샤흐 검사</small><strong>Rorschach</strong><span>도판 제시 · 내담자 접속 · 반응 기록</span><span className="assessmentCardAction">검사 준비 <b aria-hidden="true">→</b></span></button></div>:testType==='rorschach'?<RorschachRecords clients={clients} initialClientId={clientId} onDirty={setRecordsDirty}/>:!session?<div className="tatLayout"><div><TatAssetUpload available={available} onUpdated={setAvailable}/><div className="tatRow"><h2>도판 선택</h2><button onClick={()=>setOrder(tatCards.filter(c=>available.includes(c)))}>전체 선택</button><button onClick={()=>setOrder([])}>선택 해제</button></div><div className="tatGrid">{tatCards.map(card=><button key={card} className={'tatCard'+(order.includes(card)?' isSelected':'')} aria-pressed={order.includes(card)} disabled={!available.includes(card)} onClick={()=>choose(card)}>{available.includes(card)?<img loading="lazy" src={'/api/tat/image?card='+card} alt={card==='16'?'16 · 백지':card+' 도판'} style={card==='14'?{transform:'rotate(90deg)',width:'min(100%, 125px)',height:'auto',aspectRatio:'1',margin:'0 auto'}:undefined}/>:<div className="tatMissing">TAT</div>}<span>{card==='16'?'16 · 백지':card}</span>{order.includes(card)&&<em>{order.indexOf(card)+1}</em>}</button>)}</div></div>
 <aside><div className="tatPanel"><h2>검사 준비</h2><label className="tatLabel">내담자<select value={clientId} onChange={e=>setClientId(e.target.value)}><option value="">내담자를 선택해 주세요</option>{clients.map(c=><option key={c.id} value={c.id}>{c.name} · {c.clientCode}</option>)}</select></label><b>제시 순서 · {order.length}장</b><p>도판을 선택한 순서대로 제시합니다. 드래그하거나 화살표로 순서를 바꿔 주세요.</p><ol className="tatOrder">{order.map((card,n)=><li key={card} draggable onDragStart={()=>setDrag(n)} onDragOver={e=>e.preventDefault()} onDrop={()=>{if(drag!==null)move(drag,n);setDrag(null);}}><small>{n+1}</small><b>{card}</b><button aria-label={card+' 앞으로'} onClick={()=>move(n,n-1)}>↑</button><button aria-label={card+' 뒤로'} onClick={()=>move(n,n+1)}>↓</button><button aria-label={card+' 선택 해제'} onClick={()=>choose(card)}>×</button></li>)}</ol><button className="tatPrimary tatFull" disabled={busy||!clientId||!order.length||order.some(c=>!available.includes(c))} onClick={create}>{busy?'준비 중…':'검사 공간 만들기'}</button><p>접속 코드는 24시간 동안 유효합니다. 첫 도판은 ‘제시’를 누른 뒤 표시됩니다.</p></div></aside></div>:d&&<>
 <div className="tatRow"><h2>{d.clientName} · TAT</h2><ExamMeet key={d.clientId} client={d.clientId}/><Link href={'/admin/clients?client='+d.clientId}>내담자 기록 ↗</Link><button disabled={busy} onClick={()=>{if(recordsDirty&&!confirm('저장하지 않은 도판 기록을 버릴까요?'))return;setSession(null);setRecordsDirty(false);setCode('');api('/api/admin/tat').then(setSessions).catch(e=>setError(e.message));}}>검사 목록</button></div>
 <div className="tatLayout tatFocus"><div className="tatStage"><div className="tatLive"><button type="button" className="clinicJump" onClick={()=>document.querySelector('.tatFocus>aside')?.scrollIntoView()}>기록 ↓</button><b>제시 도판 {d.hidden?"가림":d.order[d.index]}</b><span>{active?'검사 진행 가능':'검사 종료·만료'}</span><span>{d.joinedAt?'내담자 접속 이력 있음':'내담자 접속 대기'}</span></div>{active&&!d.hidden?<CardViewport src={'/api/tat/image?card='+d.order[d.index]}/>:<div className="tatWait"><strong>TAT</strong><p>{active?'내담자에게는 대기 화면이 표시됩니다.':'검사가 종료되었거나 접속 시간이 만료되었습니다.'}</p></div>}
 <div className="tatRow" style={{marginTop:18}}><button disabled={busy||!active||d.index===0} onClick={()=>act('present',{index:d.index-1,hidden:false})}>← 이전</button><b>{d.order[d.index]} · {d.index+1}/{d.order.length}</b><button disabled={busy||!active||d.index===d.order.length-1} onClick={()=>act('present',{index:d.index+1,hidden:false})}>다음 →</button><button className="tatPrimary" disabled={busy||!active} onClick={()=>act('present',{index:d.index,hidden:!d.hidden})}>{d.hidden?'도판 제시':'화면 가리기'}</button></div>
 <div className="tatRow">{d.order.map((c,n)=><button key={c} disabled={busy||!active} className={n===d.index?'tatPrimary':''} onClick={()=>act('present',{index:n,hidden:false})}>{c}</button>)}</div>
 {d.view&&<p>내담자 조작 · {d.view.card} · 확대 {Math.round(d.view.scale*100)}% · 회전 {d.view.angle}° <small>({new Date(d.view.seenAt).toLocaleTimeString('ko-KR')})</small></p>}
 </div><aside><button type="button" className="clinicJump" onClick={()=>document.querySelector('.tatStage')?.scrollIntoView()}>도판 ↑</button><TatRecordEditor key={session.id} session={session} onSaved={setSession} onDirty={setRecordsDirty}/>
<details className="tatPanel" open={!!code&&!d.joinedAt}><summary>내담자 접속 정보</summary><p>Google Meet에 접속한 뒤 아래 링크와 접속 코드를 전달해 주세요.</p>{code?<div className="tatInvite"><small>이번 접속 코드</small><code>{code}</code><button onClick={()=>copy(`TAT 검사 접속\n${invite}\n접속 코드: ${code}`)}>링크·코드 복사</button></div>:<p>기존 코드는 다시 표시되지 않습니다. 필요하면 새 코드를 발급해 주세요.</p>}<button onClick={()=>copy(invite)}>접속 링크 복사</button><p style={{fontSize:12}}>유효기간 · {new Date(d.expiresAt).toLocaleString('ko-KR')}</p><button disabled={busy} onClick={()=>{if(confirm('새 코드를 발급하면 기존 접속은 해제됩니다. 발급할까요?'))act('renew');}}>새 접속 코드 발급</button></details>{active&&<button className="tatDanger tatFull" disabled={busy} style={{marginTop:18}} onClick={()=>{if(confirm('검사를 종료할까요? 내담자 화면이 종료됩니다. 도판 기록은 종료 후에도 작성할 수 있습니다.'))act('end');}}>검사 종료</button>}
 {d.recordings.length>0&&<details className="tatPanel" style={{marginTop:18}}><summary>이전 응답 녹음</summary>{d.recordings.map((r,n)=><div key={r.id} className="tatAudio"><b>이전 응답 녹음 {n+1}</b>{r.parts>0&&<><audio controls preload="none" src={`/api/tat/audio?id=${session.id}&recording=${r.id}`}/><a href={`/api/tat/audio?id=${session.id}&recording=${r.id}&download=1`}>내려받기</a></>}</div>)}</details>}

 <details className="tatPanel" style={{marginTop:18}}><summary>도판 제시 시각</summary>{d.events.map((e,n)=><p key={n} style={{fontSize:12}}>{new Date(e.at).toLocaleTimeString('ko-KR')} · {e.card} · {e.hidden?'가림':'제시'}</p>)}</details>
 {!active&&<button className="tatDanger tatFull" style={{marginTop:16}} disabled={busy} onClick={async()=>{if(!confirm('검사 기록을 삭제할까요? 반응·질문·메모와 첨부파일도 함께 삭제되며 복구할 수 없습니다.'))return;setBusy(true);try{await api('/api/admin/assessment-hub','PATCH',{action:'delete',clientId:d.clientId,key:'tat:'+session.id});setSession(null);setSessions(await api('/api/admin/tat'));setNotice('검사 기록을 삭제했습니다.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>검사 공간·기록 삭제</button>}
 </aside></div></>}
 {!session&&testType==='tat'&&sessions.length>0&&<div className="tatSessionList"><h2>검사 기록</h2>{sessions.map(s=><div className="hubProjectiveRow" key={s.id}><button onClick={()=>{setSession(s);setRecordsDirty(false);setCode('');setError('');setNotice('');}}><b>{s.data.clientName} · TAT</b><span>{new Date(s.created_at).toLocaleDateString('ko-KR')} · {s.data.endedAt||Date.parse(s.data.expiresAt)<Date.now()?'종료·만료':'진행 가능'}</span></button><button disabled={busy} onClick={async()=>{if(!confirm(s.data.clientName+' · TAT 검사를 삭제할까요? 반응·질문·메모와 첨부파일도 함께 삭제되며 복구할 수 없습니다. 진행 중인 검사실도 종료됩니다.'))return;setBusy(true);try{await api('/api/admin/assessment-hub','PATCH',{action:'delete',clientId:s.data.clientId,key:'tat:'+s.id});setSessions(await api('/api/admin/tat'));}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>삭제</button></div>)}</div>}
 </section></div>;
}


