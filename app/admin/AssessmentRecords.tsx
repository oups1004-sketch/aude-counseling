"use client";
import OfficeSegments from './OfficeSegments'
import { officeFetch } from "./officeData";
import dynamic from 'next/dynamic'
const Registration=dynamic(()=>import('./assessments/Registration'))
import Link from 'next/link';
import { FormEvent,useCallback,useEffect,useState } from 'react';
import { seoulDate } from '../lib/operations-model';
import {interpretationMinutes,type AssessmentEntry,type StockItem} from '../lib/assessment-hub-model';
import './assessment-hub.css';
import './exam-work.css'
import './exam-summary.css'
import {schedule} from './reportInfo'
const testTitles:Record<string,string>={'MMPI-2':'다면적 인성검사',TCI:'기질 및 성격검사',MBTI:'성격유형검사','NEO-PI':'성격 5요인 검사',Strong:'직업흥미검사','U&I':'학습유형검사',HTP:'집·나무·사람 그림검사',KFD:'동적가족화검사',SCT:'문장완성검사',TAT:'주제통각검사',Rorschach:'로르샤흐 검사'}
function formatDay(v:string){return v.replace(/^(\d{4})-(\d{2})-(\d{2})/,'$1. $2. $3.')}
function range(values:(string|undefined)[],fallback:string){
 const dates=Array.from(new Set(values.filter((v):v is string=>!!v)))
 if(!dates.length)return fallback
 if(dates.length===1&&values.every(Boolean))return formatDay(dates[0])
 return values.filter(Boolean).length+' / '+values.length+'건'+(dates.length>1?' · 날짜별 기록':'')
}
const ReportEditor=dynamic(()=>import('./ReportEditor'))
export type AssessmentRecord={reportSentDate?:string;sharedPath?:string;usage?:string;fee?:string;price?:number;chargeId?:string;performedDate?:string;completedDate?:string;scheduledDate?:string;id:string;testName:string;date:string;status:string;scores:string;note:string;deliveryText?:string;interpretationDate:string;reaction:string;updatedAt:string;stockItemId?:string;deletedAt?:string;resultFile?:{name:string};summaryFile?:{name:string}};
const suggestions=['MMPI-2','MMPI-A','TCI 성인용','JTCI 청소년용','SCT','HTP','KFD','TAT','Rorschach','로르샤흐','MBTI','STRONG','NEO'];
const directTest=(name:string)=>/^(HTP|KFD|TAT|Rorschach|로르샤흐|로샤|BGT|SCT)(?:[\s(·-]|$)/i.test(name.trim());
export default function AssessmentRecords({tabVisible=true,orderId,focusKey,clientId,clientName,initial,onRecordsChange,onDirty}:{tabVisible?:boolean;orderId?:string;focusKey?:string;clientId:string;clientName:string;initial:AssessmentRecord[];onRecordsChange?:(records:AssessmentRecord[])=>void;onDirty?:(dirty:boolean)=>void}){
 const [register,setRegister]=useState(false)
 const [requestId,setRequestId]=useState(()=>crypto.randomUUID());
 const [records,setRecords]=useState(initial),[entries,setEntries]=useState<AssessmentEntry[]>([]),[stock,setStock]=useState<StockItem[]>([]),[editing,setEditing]=useState<AssessmentRecord|null|undefined>(undefined),[projective,setProjective]=useState<AssessmentEntry|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[dirty,setDirty]=useState(false),[loaded,setLoaded]=useState(false);
 const [testName,setTestName]=useState(editing?.testName||''),[stage,setStage]=useState(editing?.status||'발송 전'),[expanded,setExpanded]=useState(focusKey||'');
 const matchingStock=stock.filter(s=>s.name.trim().toLowerCase()===testName.trim().toLowerCase());
 const [report,write]=useState(false)
 const reload=useCallback(async()=>{const r=await officeFetch('/api/admin/assessment-hub?detail=1&clientId='+clientId,{cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(d.error);setEntries(d.entries);setLoaded(true);},[clientId]);
 useEffect(()=>{if(editing===undefined)return;let live=true
 officeFetch('/api/admin/assessment-hub').then(r=>r.json()).then(d=>{if(live&&d.stock)setStock(d.stock)}).catch(()=>{})
 return ()=>{live=false}},[editing])
 useEffect(()=>{if(!tabVisible||dirty||busy)return;reload().catch(e=>setMessage(e.message));},[reload,tabVisible]);
 useEffect(()=>{if(!tabVisible)return;const refresh=()=>{if(!dirty&&!busy)void reload().catch(e=>setMessage(e.message));};window.addEventListener('focus',refresh);return()=>window.removeEventListener('focus',refresh);},[dirty,busy,reload,tabVisible]);
 useEffect(()=>{onDirty?.(dirty||busy);},[dirty,busy,onDirty]);
 useEffect(()=>{if(!dirty)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
 function start(r:AssessmentRecord|null){if(busy||(dirty&&!confirm('저장하지 않은 검사 내용을 버릴까요?')))return;setRequestId(crypto.randomUUID());setEditing(r);setTestName(r?.testName||'');setStage(!r||r.status==='발송 전'?'발송 전':r.status==='해석 완료'?'해석 완료':'검사 진행 중');setProjective(null);setExpanded(r?'slot:'+r.id:'new');setDirty(false);setMessage('');}
 function cancel(){if(busy||(dirty&&!confirm('저장하지 않은 내용을 버릴까요?')))return;setEditing(undefined);setProjective(null);setDirty(false);}
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setMessage('');const form=new FormData(e.currentTarget);form.set('manualOnly','1');form.set('clientId',clientId);form.set('requestId',requestId);if(editing){form.set('recordId',editing.id);form.set('updatedAt',editing.updatedAt);}try{const r=await officeFetch('/api/admin/assessments',{method:'POST',body:form});const d=await r.json();if(!r.ok)throw new Error(d.error);setRecords(d.records);onRecordsChange?.(d.records);setEditing(undefined);setDirty(false);await reload();setMessage(d.notice||'검사 기록을 저장했습니다.');}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
 async function action(entry:AssessmentEntry,action:string,extra:object={}){setBusy(true);setMessage('');try{const r=await officeFetch('/api/admin/assessment-hub',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({clientId,key:entry.key,action,...extra})});const d=await r.json();if(!r.ok)throw new Error(d.error);if(entry.source==='slot'){const r=await officeFetch('/api/admin/clients?client='+clientId,{cache:'no-store'});if(!r.ok)throw new Error('내담자 기록을 다시 불러와 주세요.');const clients=await r.json();const next=clients.find((c:{id:string})=>c.id===clientId)?.assessments||[];setRecords(next);onRecordsChange?.(next);}setProjective(null);setDirty(false);await reload();}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
 const fileUrl=(r:AssessmentRecord,kind:string)=>`/api/admin/assessments?clientId=${clientId}&recordId=${r.id}&kind=${kind}`;
 const recordMap=new Map(records.map(r=>[r.id,r]));
 const visible=entries.filter(e=>!e.deletedAt&&(orderId?e.orderId===orderId:!focusKey||focusKey===e.key));
 const byOrder=new Map<string,AssessmentEntry[]>()
 for(const item of visible){
  const id=item.orderId||item.key
  const list=byOrder.get(id)
  if(list)list.push(item);else byOrder.set(id,[item])
 }
 const batches=Array.from(byOrder.values())
 const active=visible.find(e=>e.key===expanded)||(focusKey||batches.length===1?visible[0]:undefined)
 const group=active?visible.filter(e=>active.orderId?e.orderId===active.orderId:e.id===active.id):[]
 const editForm=()=><form key={editing?.id||'new'} className="assessmentSlotForm assessmentExpanded" onSubmit={submit} onChange={()=>setDirty(true)}><fieldset disabled={busy} className="hubFieldset">
 <label>검사명<input name="testName" list="assessment-tests" required value={testName} onChange={e=>setTestName(e.target.value)} placeholder="검사명 선택 또는 입력"/></label>
 <datalist id="assessment-tests">{Array.from(new Set([...stock.map(s=>s.name),...suggestions])).map(n=><option key={n} value={n} label={stock.filter(s=>s.name===n).map(s=>s.format+' · '+s.remaining+'부').join(' / ')}/>)}</datalist>
 {matchingStock.length>0&&<small className="assessmentStockCount">{matchingStock.map(s=>s.format+' · 잔여 '+s.remaining+'부').join(' / ')}</small>}
 {matchingStock.length>0&&<label>보유 검사지<select key={testName} name="stockItemId" defaultValue={editing?.stockItemId||''} disabled={!!editing?.stockItemId||stage==='발송 전'}><option value="">재고 사용 안 함 · 외부 자료 / 발송 전</option>{matchingStock.map(s=><option key={s.id} value={s.id} disabled={s.remaining<=0}>{s.format} · 잔여 {s.remaining}부</option>)}</select></label>}
 {editing?.stockItemId&&<small>기존 검사지 사용 기록은 유지됩니다.</small>}
 <div className="hubFormGrid"><label>진행 상태<select name="stage" value={stage} onChange={e=>setStage(e.target.value)}><option value="발송 전">검사 대기</option><option>검사 진행 중</option><option>해석 완료</option></select></label>
 <label>검사지 발송일<input name="date" type="date" defaultValue={editing?.date||''}/></label>
 <label>결과지·해석지 이메일 발송일<input type="date" name="reportSentDate" max={seoulDate()} defaultValue={editing?.reportSentDate||''}/></label>
 {directTest(testName)&&<label>검사 실시일<input name="performedDate" type="date" defaultValue={editing?.performedDate||''}/></label>}
 {editing?.scheduledDate&&<label>기존 해석 예정일<input name="scheduledDate" type="date" defaultValue={editing.scheduledDate}/></label>}
 {stage==='해석 완료'&&<label>실제 해석일<input name="interpretationDate" type="date" defaultValue={editing?.interpretationDate||seoulDate()}/></label>}</div>
 <details><summary>검사 자료 첨부</summary><label>검사 결과 PDF<input type="file" name="resultFile" accept="application/pdf"/></label></details>
 <label>상담자 메모 · 보고서 제외<textarea name="note" rows={3} maxLength={8000} defaultValue={editing?.note||''}/></label>
 </fieldset><div className="assessmentSlotActions"><button type="button" disabled={busy} onClick={cancel}>취소</button><button className="workspacePrimary" disabled={busy}>{busy?'저장 중…':'검사 저장'}</button></div></form>;
 const projectiveForm=()=>projective&&<form className="assessmentSlotForm" onChange={()=>setDirty(true)} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void action(projective,'metadata',{date:f.get('date'),interpretationDate:f.get('interpretationDate'),scheduledDate:f.get('scheduledDate'),updatedAt:projective.updatedAt});}}><b>{projective.testName} 날짜 수정</b><label>검사 실시일<input name="date" type="date" defaultValue={projective.date}/></label><label>실제 해석일<input name="interpretationDate" type="date" defaultValue={projective.manualInterpretationDate}/></label><label>해석 예정일<input name="scheduledDate" type="date" defaultValue={projective.scheduledDate||''}/></label><div className="assessmentSlotActions"><button type="button" disabled={busy} onClick={cancel}>취소</button><button disabled={busy}>저장</button></div></form>;
 return <section className="sessionSection assessmentDrawer" onClickCapture={e=>{if(dirty&&(e.target as HTMLElement).closest('a')&&!confirm('저장하지 않은 검사 내용을 버리고 이동할까요?')){e.preventDefault();e.stopPropagation();}}}>
 {loaded&&!active&&visible.length>1&&<small>검사를 선택하면 해석보고서를 작성할 수 있어요.</small>}
 {message&&<p className="assessmentMessage" role="status">{message}</p>}
 {loaded&&active&&<OfficeSegments className="examModes" aria-label="검사 기록 보기"><button aria-pressed={!report} disabled={dirty||busy} onClick={()=>write(false)}>검사 관리</button><button aria-pressed={report} disabled={dirty||busy} onClick={()=>{setEditing(undefined);setProjective(null);write(true)}}>해석보고서</button></OfficeSegments>}
 {report&&active?<ReportEditor key={active.orderId||active.id} client={clientId} name={clientName} items={group} onDirty={setDirty}/>:<div className="assessmentDrawerBody">
 <div className="assessmentTop" hidden={!!focusKey}><h3>검사 기록 <small>{visible.length}건</small></h3>{!focusKey&&<button type="button" disabled={!loaded||busy||dirty} onClick={()=>setRegister(true)}>＋ 검사 등록</button>}{register&&<Registration initialClient={clientId} onClose={()=>setRegister(false)} onSaved={async n=>{
 setRegister(false);setMessage(n)
 try{const res=await officeFetch('/api/admin/clients?client='+clientId);if(!res.ok)throw Error();const [c]=await res.json();setRecords(c.assessments);onRecordsChange?.(c.assessments);await reload()}catch{setMessage(n+' · 새로고침해 주세요.')}
 }}/>}</div>
 {editing===null&&editForm()}
 {!loaded?<p>검사 기록을 불러오는 중…</p>:!visible.length?<p className="hubEmpty">등록된 검사가 없습니다.</p>:<div className="assessmentSlots">{batches.map(batch=>{
 const first=batch[0],multi=batch.length>1
 const {done,planned,label,value}=schedule(batch)
 const target=planned||batch.find(t=>!t.interpretationDate&&t.status!=='해석 완료')||first
 const open=batch.some(t=>t.key===expanded)
 const canBook=target.orderId||['검사 진행 중','해석 예정'].includes(target.status)
 const plan=first.plan==='basic'?'기본 성격검사 3종':first.plan==='custom'?'개인 맞춤형 검사':multi?'심리검사 묶음':'단일 심리검사'
 const stage=done?'해석 완료':planned?'해석 예정':target.status
 const price=first.fee==='3회기 무료'?'상담 포함':first.price!=null?first.price.toLocaleString('ko-KR')+'원':''
 return <article key={first.orderId||first.key} className="examSummary">
 <button type="button" className="examHead" aria-expanded={open} disabled={dirty||busy} onClick={()=>{setExpanded(open?'':first.key);setEditing(undefined);setProjective(null)}}>
 <span><strong>{multi?plan:first.testName}</strong>{!multi&&<em>{testTitles[first.testName]}</em>}
 <small>{!multi&&plan+' · '}해석상담 {interpretationMinutes(batch,60)}분{price&&' · '+price}</small></span>
 <b data-stage={stage}>{stage}</b><i aria-hidden="true">{open?'⌃':'⌄'}</i></button>
 {multi&&<div className="examTags">{batch.map(t=><span key={t.key}>{t.testName}</span>)}</div>}
 {open&&<div className="assessmentExpanded">
 {!editing&&!projective&&<>
 <dl className="examFacts">
 <div><dt>{first.source==='slot'?'검사지 발송':'검사 실시'}</dt><dd>{range(batch.map(t=>t.date),'미등록')}</dd></div>
 {batch.some(t=>recordMap.get(t.id)?.performedDate)&&<div><dt>검사 실시</dt><dd>{range(batch.map(t=>recordMap.get(t.id)?.performedDate),'미등록')}</dd></div>}
 <div><dt>{label}</dt><dd>{formatDay(value)}</dd></div>
 {first.source==='slot'&&<div><dt>결과지 이메일 발송</dt><dd>{range(batch.map(t=>recordMap.get(t.id)?.reportSentDate),'발송 기록 없음')}</dd></div>}
 </dl>
 <div className="examNext">{done?<button onClick={()=>{setExpanded(first.key);write(true)}}>해석보고서 작성</button>:canBook?<Link href={target.appointmentId?`/admin/calendar?client=${clientId}&appointment=${target.appointmentId}`:`/admin/calendar?client=${clientId}&interpret=${encodeURIComponent(target.key)}${target.scheduledDate?'&new='+target.scheduledDate:''}`}>{target.appointmentId?'일정 보기':'＋ 해석 일정 등록'}</Link>:null}</div>
 </>}
 {batch.map(entry=>{
 const r=recordMap.get(entry.id)
 const content=<div className="examTools">
 {!editing&&!projective&&<button type="button" disabled={busy||dirty||entry.source==='slot'&&!r} onClick={()=>{if(entry.source==='slot')r&&start(r);else{setProjective(entry);setEditing(undefined)}}}>수정</button>}
  {!editing&&!projective&&<>{entry.source!=='slot'?<Link href={`/admin/assessments?view=projective&type=${entry.source}&record=${entry.id}&client=${clientId}`}>검사 기록 열기 ↗</Link>:r&&<><div className="assessmentStoredFiles">{r.resultFile&&<a target="_blank" rel="noreferrer" href={fileUrl(r,'result')}>{r.resultFile.name} ↗</a>}{r.summaryFile&&<a target="_blank" rel="noreferrer" href={fileUrl(r,'summary')}>{r.summaryFile.name} ↗</a>}</div>{(r.scores||r.note||r.reaction)&&<details className="assessmentRecordNotes"><summary>내부 기록 · 보고서 제외</summary><p>{r.scores}</p><p>{r.note}</p><p>{r.reaction}</p></details>}</>}
 <div className="hubActions">{entry.source==='slot'&&['TAT','Rorschach'].includes(entry.testName)&&<Link href={`/admin/assessments?view=projective&type=${entry.testName.toLowerCase()}&client=${clientId}`}>검사 실시 ↗</Link>}<details><summary aria-label="더보기">•••</summary><button type="button" disabled={busy||dirty} onClick={()=>{if(confirm(`${entry.testName} · ${entry.date||'날짜 미입력'} 검사 기록을 삭제할까요?${entry.source==='slot'?' 첨부파일':' 반응·질문·그림·메모'}도 함께 삭제되며 복구할 수 없습니다. 사용한 검사지는 재고로 돌아가지 않습니다.`))void action(entry,'delete');}}>삭제</button></details></div></>}
 {editing?.id===entry.id&&editForm()}{projective?.key===entry.key&&projectiveForm()}
</div>
 return multi?<details key={entry.key} className="examIndividual"><summary>{entry.testName} · 개별 기록</summary><p>발송 {entry.date||'미등록'}　결과지 {r?.reportSentDate||'발송 기록 없음'}</p>{content}</details>:<div key={entry.key}>{content}</div>
 })}
 </div>}</article>;})}</div>}

 </div>}
 </section>;
}
