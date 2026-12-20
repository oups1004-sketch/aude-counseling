'use client';
import {Clock3} from 'lucide-react'
import OfficeSegments from '../OfficeSegments'
import { officeFetch } from "../officeData";
import OfficeLoading from "../loading";
import { useRef,FormEvent,useMemo,useCallback,useEffect,useState } from 'react';
import Link from 'next/link';

import {direct} from '../../lib/exam-order'
import {Fragment} from 'react'
import dynamic from 'next/dynamic'
const Registration=dynamic(()=>import('./Registration'))
const Records=dynamic(()=>import('../AssessmentRecords'))
const ProjectiveTests=dynamic(()=>import('./ProjectiveTests'),{loading:()=> <OfficeLoading/>});
import { paymentMethods,seoulDate,seoulLocal } from '../../lib/operations-model';
import {planTitle,interpretationMinutes,type AssessmentEntry,type StockItem} from '../../lib/assessment-hub-model';
import '../assessment-hub.css';
import '../exam-work.css'
async function api(method='GET',body?:unknown){const r=await officeFetch('/api/admin/assessment-hub',{method,cache:'no-store',...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok)throw new Error(d.error||'불러오지 못했습니다.');return d;}
export default function Assessments(){
 const [expanded,expand]=useState(''),[records,setRecords]=useState<Record<string,any[]>>({})
 const [register,setRegister]=useState(false),[notice,setNotice]=useState('');
 const [view,setView]=useState('overview'),[entries,setEntries]=useState<AssessmentEntry[]>([]),[stock,setStock]=useState<StockItem[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[dirty,setDirty]=useState(false),[query,setQuery]=useState(''),[status,setStatus]=useState('전체'),[service,setService]=useState('전체');
 const generation=useRef(0)
 const updated=useRef(0)
 const load=useCallback(async()=>{
  const id=++generation.current
  try{
   const d=await api()
   if(id!==generation.current)return
   updated.current=Date.now()
   setEntries(d.entries);setStock(d.stock)
  }catch(e){if(id===generation.current)throw e}
  finally{if(id===generation.current)setLoading(false)}
 },[])
 useEffect(()=>{
  const initial=new URLSearchParams(location.search).get('view')
  if(initial==='projective')setView('projective')
  else {
   if(initial==='stock')setView('stock')
   void load().catch(e=>setError(e.message))
  }
 },[load])
 useEffect(()=>{
  const refresh=()=>{if(!dirty&&view!=='projective'&&Date.now()-updated.current>=2000)void load().catch(e=>setError(e.message))}
  window.addEventListener('focus',refresh)
  return()=>window.removeEventListener('focus',refresh)
 },[dirty,view,load])
 const grouped=useMemo(()=>{
  const groups=new Map<string,AssessmentEntry[]>()
  for(const e of entries){
   if(e.deletedAt)continue
   const k=e.clientId+':'+(e.orderId||e.key)
   const list=groups.get(k)
   if(list)list.push(e);else groups.set(k,[e])
  }
  return Array.from(groups.values())
 },[entries])
 const visible=useMemo(()=>{
  const term=query.trim().toLowerCase()
  return grouped.filter(list=>{
   const e=list[0],personal=e.usage?e.usage==='개인상담 중 심리검사':/개인상담|온라인/.test(e.service)
   return (service==='전체'||personal===(service==='개인상담'))&&
    (status==='전체'||list.some(t=>t.status===status)||status==='실시 예정'&&!!e.examTime)&&
    (!term||[e.clientName,e.plan?planTitle[e.plan]:"",...list.map(t=>t.testName)].join(' ').toLowerCase().includes(term))
  })
 },[grouped,status,service,query])
 const drawer=useRef<HTMLDialogElement>(null),serial=useRef(0)
 const [target,setTarget]=useState<AssessmentEntry>()
 function close(){
 if(dirty&&!confirm('저장되지 않은 변경사항을 버릴까요?'))return
 serial.current++;drawer.current?.close();setTarget(undefined);expand('');setDirty(false)
 }
 async function toggle(e:AssessmentEntry){
 const token=++serial.current
 void officeFetch("/api/admin/assessment-hub?detail=1&clientId="+e.clientId).catch(()=>{})
 expand(e.key);setTarget(e);setRecords({});drawer.current?.showModal()
 try{
 const res=await officeFetch('/api/admin/assessments?kind=records&clientId='+e.clientId)
 if(!res.ok)throw Error()
 const data=await res.json()
 if(token===serial.current)setRecords({[e.clientId]:data.records})
 }catch{if(token===serial.current){close();setError('검사 기록을 열지 못했습니다.')}}
 }
 function tab(v:string){if(v===view)return;if(register&&!confirm("등록 중인 검사를 취소할까요?"))return;setRegister(false);if(dirty&&!confirm('저장하지 않은 입력을 버리고 이동할까요?'))return;expand('');setDirty(false);setView(v);setError('');if(v!=='projective'&&(view==='projective'||(!loading&&(error||Date.now()-updated.current>15000))))void load().catch(e=>setError(e.message));}
 return <main data-office-dirty={dirty} className="adminShell adminDesign" onClickCapture={e=>{if(dirty&&(e.target as HTMLElement).closest('a')&&!confirm('저장하지 않은 입력을 버리고 이동할까요?')){e.preventDefault();e.stopPropagation();}}}><section className="adminDashboard workspacePage assessmentHub"><div className="hubHeading"><div><h1>심리검사</h1></div>{view==="overview"&&<button className="hubPrimary" disabled={dirty} onClick={()=>setRegister(v=>!v)}>＋ 검사 등록</button>}</div>{notice&&<p role="status">{notice}</p>}{register&&view==="overview"&&<Registration onClose={()=>setRegister(false)} onSaved={async n=>{setNotice(n);setRegister(false);setQuery("");setService("전체");setStatus("전체");await load().catch(()=>setError("등록 완료 · 목록을 새로고침해 주세요."))}}/>}<OfficeSegments className="hubTabs" aria-label="심리검사 메뉴">{[['overview','검사 현황'],['projective','투사검사'],['stock','검사지 재고']].map(([v,label])=><button key={v} aria-pressed={view===v} onClick={()=>tab(v)}>{label}</button>)}</OfficeSegments>{error&&<p role="alert" className="hubError">{error} <button onClick={()=>{setError('');void load().catch(e=>setError(e.message));}}>다시 불러오기</button></p>}
 {view==='projective'?<ProjectiveTests onDirty={setDirty}/>:loading?<OfficeLoading />:view==='stock'?<StockPanel stock={stock} entries={entries} onSaved={load} onDirty={setDirty}/>:<><div className="hubFilters"><input aria-label="내담자·검사 검색" placeholder="내담자 · 상품 · 검사명 검색" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="해석 상태" value={status} onChange={e=>setStatus(e.target.value)}>{['전체','실시 예정','검사 대기','검사 진행 중','해석 예정','해석 완료'].map(s=><option key={s}>{s}</option>)}</select><select aria-label="이용 구분" value={service} onChange={e=>setService(e.target.value)}>{['전체','개인상담','검사·해석상담'].map(s=><option key={s}>{s}</option>)}</select></div><div className="hubTableWrap"><style>{`.hubTableWrap .hubTable.examOverview :is(th,td){text-align:center;vertical-align:middle}.hubTable.examOverview .examName{display:inline-flex;justify-content:center;text-align:center}`}</style><table className="hubTable examOverview"><thead><tr><th>내담자</th><th>이용 구분</th><th>검사 구성</th><th>총 금액</th><th>상태</th><th>일정</th></tr></thead><tbody>{visible.map(list=>{
 const e=list[0],open=list.find(t=>!t.appointmentId&&t.status!=='해석 완료'),reserved=list.find(t=>t.appointmentId&&t.scheduledAt)
 const state=e.examTime?'실시 예정':reserved?'해석 예정':list.every(t=>t.status==='해석 완료')?'해석 완료':list.some(t=>t.status==='검사 진행 중')?'검사 진행 중':open?.status||e.status
 const href='/admin/calendar?client='+e.clientId
 return <Fragment key={e.key}><tr onClick={ev=>{if(!(ev.target as HTMLElement).closest('a'))void toggle(e)}} style={{cursor:'pointer'}}>
 <td><button className="examName" aria-expanded={expanded===e.key}>{e.clientName}</button></td>
 <td>{e.usage!=='개인상담 중 심리검사'&&e.plan?<span style={{display:'inline-flex',flexDirection:'column',alignItems:'center',gap:4,verticalAlign:'middle',whiteSpace:'nowrap'}}>
 <span style={{color:'#29486c',fontSize:14,fontWeight:600,lineHeight:1.4}}>{planTitle[e.plan]}</span>
 <small style={{display:'inline-flex',alignItems:'center',gap:4,color:'#60738a',fontSize:12,fontWeight:400,lineHeight:1.4,fontVariantNumeric:'tabular-nums'}}><Clock3 aria-hidden="true" size={13} strokeWidth={1.6}/>해석 {interpretationMinutes(list,60)}분</small>
 </span>:e.usage||e.service||'구분 미입력'}</td>
 <td style={{whiteSpace:'normal',minWidth:145,maxWidth:265,overflowWrap:'anywhere'}}>{list.map(t=>t.testName).join(' · ')}</td>
 <td>{e.price===undefined?'—':e.fee==='3회기 무료'?'상담 포함':e.price.toLocaleString('ko-KR')+'원'}</td>
 <td><span className={'hubBadge '+(state==='해석 완료'?'done':state.endsWith('예정')?'reserved':'waiting')}>{state}</span></td>
 <td>{e.orderId&&!e.examTime&&!e.examDone&&list.some(t=>direct.includes(t.testName)&&t.status!=='해석 완료'&&!t.appointmentId)&&<div><Link prefetch={false} href={href+'&exam='+e.orderId}>실시 일정 등록</Link></div>}{e.examTime&&<div><Link href={href+'&appointment='+e.examAppointmentId}>실시 {seoulLocal(e.examTime).replace('T',' ')}</Link></div>}
 {reserved&&<div><Link href={href+'&appointment='+reserved.appointmentId}>해석 {seoulLocal(reserved.scheduledAt).replace('T',' ')}</Link></div>}
 {open&&(open.orderId||open.status!=='검사 대기')?<Link prefetch={false} href={href+'&interpret='+encodeURIComponent(open.key)+(open.scheduledDate?'&new='+open.scheduledDate:'')}>{open.scheduledDate} 해석 일정 등록</Link>:!reserved&&!e.examTime&&e.interpretationDate}</td></tr>
 </Fragment>
 })}</tbody></table>{!visible.length&&<p className="hubEmpty">검사 기록 없음</p>}</div></>}
 <dialog ref={drawer} className="examDrawer" aria-label="심리검사 상세" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.clientX<e.currentTarget.getBoundingClientRect().left)close()}}>
 {target&&<><div className="reportBar"><h2>{target.clientName}</h2><button aria-label="닫기" onClick={close}>×</button></div>
 {records[target.clientId]?<Records key={target.key} focusKey={target.key} orderId={target.orderId} clientName={target.clientName} clientId={target.clientId} initial={records[target.clientId]} onDirty={setDirty} onRecordsChange={list=>{setRecords({[target.clientId]:list});void load().catch(()=>setError('다시 불러와 주세요.'))}}/>:'불러오는 중…'}</>}
 </dialog></section></main>;
}
function StockPanel({stock,entries,onSaved,onDirty}:{stock:StockItem[];entries:AssessmentEntry[];onSaved:()=>Promise<void>;onDirty:(value:boolean)=>void}){
 const [adding,setAdding]=useState(false),[itemId,setItemId]=useState(''),[kind,setKind]=useState('purchase'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[requestId,setRequestId]=useState(()=>crypto.randomUUID()),[newId,setNewId]=useState(()=>crypto.randomUUID()),[dirty,setDirty]=useState(false);
 useEffect(()=>{onDirty(dirty||busy);return()=>onDirty(false);},[dirty,busy,onDirty]);
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);setBusy(true);setError('');try{await api('POST',{requestId,itemId:itemId||newId,kind,name:f.get('name'),format:f.get('format'),date:f.get('date'),amount:Number(f.get('amount')),method:f.get('method'),quantity:Number(f.get('quantity')),note:f.get('note')});await onSaved();setAdding(false);setDirty(false);setRequestId(crypto.randomUUID());setNewId(crypto.randomUUID());}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <><div className="hubActions"><button className="hubPrimary" onClick={()=>{if(adding&&dirty&&!confirm('입력 중인 재고 기록을 버릴까요?'))return;setAdding(v=>!v);setDirty(false);}} disabled={busy}>＋ 구매·수량 기록</button></div>{error&&<p role="alert" className="hubError">{error}</p>}{adding&&<form className="hubStockForm" onSubmit={submit} onChange={()=>setDirty(true)}><fieldset disabled={busy} className="hubFieldset"><div className="hubFormGrid"><label>검사지<select value={itemId} onChange={e=>{setItemId(e.target.value);if(!e.target.value)setKind('purchase');}}><option value="">새 검사지 등록</option>{stock.map(s=><option key={s.id} value={s.id}>{s.name} · {s.format}</option>)}</select></label><label>구분<select value={kind} onChange={e=>setKind(e.target.value)}><option value="purchase">신규 구매</option><option value="initial">초기 보유 수량</option><option value="adjustment" disabled={!itemId}>수량 정정</option></select></label>{!itemId&&<><label>검사명<input name="name" required maxLength={100} placeholder="예: MMPI-2 / TCI 성인용"/></label><label>종류<select name="format"><option>온라인 인증코드</option><option>종이 검사지</option><option>기타</option></select></label></>}<label>날짜<input name="date" type="date" required defaultValue={seoulDate()}/></label><label>{kind==='adjustment'?'증감 수량 · 반환 +1 / 차감 -1':'수량'}<input name="quantity" type="number" step={1} min={kind!=='adjustment'?1:-100000} max={100000} required/></label>{kind==='purchase'&&<><label>총 결제 금액 (원)<input type="number" name="amount" inputMode="numeric" min="1" max="1000000000" required/></label><label>결제 수단<select name="method" required defaultValue=""><option value="" disabled>선택</option>{paymentMethods.map(v=><option key={v}>{v}</option>)}</select></label></>}</div><label>{kind==='adjustment'?'정정 사유 · 필수':'메모'}<input name="note" required={kind==='adjustment'} maxLength={1000}/></label></fieldset><div className="hubActions"><button type="button" disabled={busy} onClick={()=>{setAdding(false);setDirty(false);}}>취소</button><button disabled={busy} className="hubPrimary">{busy?'저장 중…':kind==='purchase'?'재고 · 지출 등록':'저장'}</button></div></form>}
 <div className="hubStockGrid">{stock.map(s=><article className="hubStockCard" key={s.id}><small>{s.format}</small><h2>{s.name}</h2><div className={'hubStockCount '+(s.remaining<=0?'low':'')}><strong>{s.remaining}</strong><span>개 남음</span></div><p>구매·초기 {s.purchased} · 사용 {s.used} · 정정 {s.adjustment>0?'+':''}{s.adjustment}</p>{s.remaining<0&&<p className="hubError">구매 또는 초기 보유 수량을 확인해 주세요.</p>}<details><summary>사용 기록 · {s.used}건</summary>{s.used>entries.filter(e=>e.stockItemId===s.id).length&&<p>삭제된 검사 사용량 {s.used-entries.filter(e=>e.stockItemId===s.id).length}건 포함</p>}{entries.filter(e=>e.stockItemId===s.id).map(e=><p key={e.key}><Link href={'/admin/clients?client='+e.clientId}>{e.clientName}</Link> · {e.testName} · {e.date||'날짜 미입력'}{e.deletedAt?' · 기록 삭제됨':''}</p>)}</details><details><summary>구매·정정 내역</summary>{s.movements.map(m=><p key={m.id}>{m.date} · {m.amount?'구매 '+m.amount.toLocaleString('ko-KR')+'원':m.kind==='initial'?'초기':m.kind==='purchase'?'구매·초기':'정정'} {m.quantity>0?'+':''}{m.quantity}개{m.note?' · '+m.note:''}</p>)}</details><button type="button" className="eraseRecord" disabled={busy} onClick={async()=>{if(!confirm(s.name+' 재고와 수량 기록을 영구 삭제할까요?'))return;setBusy(true);setError('');try{const r=await officeFetch('/api/admin/operations',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({stock:s.id})});if(!r.ok)throw Error((await r.json()).error);await onSaved()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}}>재고 삭제</button></article>)}</div>{!stock.length&&<p className="hubEmpty">등록된 검사지 없음</p>}</>;
}


