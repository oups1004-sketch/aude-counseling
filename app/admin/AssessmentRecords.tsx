"use client";
import { officeFetch } from "./officeData";
import dynamic from 'next/dynamic'
const Registration=dynamic(()=>import('./assessments/Registration'))
import Link from 'next/link';
import { FormEvent,useCallback,useEffect,useRef,useState } from 'react';
import { seoulLocal,seoulDate } from '../lib/operations-model';
import type { AssessmentEntry,StockItem } from '../lib/assessment-hub-model';
import './assessment-hub.css';
export type AssessmentRecord={reportSentDate?:string;sharedPath?:string;usage?:string;fee?:string;price?:number;chargeId?:string;performedDate?:string;completedDate?:string;scheduledDate?:string;id:string;testName:string;date:string;status:string;scores:string;note:string;deliveryText?:string;interpretationDate:string;reaction:string;updatedAt:string;stockItemId?:string;deletedAt?:string;resultFile?:{name:string};summaryFile?:{name:string}};
const suggestions=['MMPI-2','MMPI-A','TCI 성인용','JTCI 청소년용','SCT','HTP','KFD','TAT','Rorschach','로르샤흐','MBTI','STRONG','NEO'];
const directTest=(name:string)=>/^(HTP|KFD|TAT|Rorschach|로르샤흐|로샤|BGT|SCT)(?:[\s(·-]|$)/i.test(name.trim());
export default function AssessmentRecords({orderId,focusKey,clientId,clientName,initial,onRecordsChange,onDirty}:{orderId?:string;focusKey?:string;clientId:string;clientName:string;initial:AssessmentRecord[];onRecordsChange?:(records:AssessmentRecord[])=>void;onDirty?:(dirty:boolean)=>void}){
 const [register,setRegister]=useState(false)
 const [requestId,setRequestId]=useState(()=>crypto.randomUUID());
 const [records,setRecords]=useState(initial),[entries,setEntries]=useState<AssessmentEntry[]>([]),[stock,setStock]=useState<StockItem[]>([]),[editing,setEditing]=useState<AssessmentRecord|null|undefined>(()=>orderId?undefined:initial.find(r=>focusKey==="slot:"+r.id)),[projective,setProjective]=useState<AssessmentEntry|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[dirty,setDirty]=useState(false),[loaded,setLoaded]=useState(false);
 const [testName,setTestName]=useState(editing?.testName||''),[stage,setStage]=useState(editing?.status||'발송 전'),[expanded,setExpanded]=useState(focusKey||'');
 const matchingStock=stock.filter(s=>s.name.trim().toLowerCase()===testName.trim().toLowerCase());
 const [preview,setPreview]=useState<string|null>(null),[previewReady,setPreviewReady]=useState(false);const previewRef=useRef<HTMLIFrameElement>(null);
 const reload=useCallback(async()=>{const r=await officeFetch('/api/admin/assessment-hub?clientId='+clientId,{cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(d.error);setEntries(d.entries);setStock(d.stock);setLoaded(true);},[clientId]);
 useEffect(()=>{reload().catch(e=>setMessage(e.message));},[reload]);
 useEffect(()=>{const refresh=()=>{if(!dirty&&!busy)void reload().catch(e=>setMessage(e.message));};window.addEventListener('focus',refresh);return()=>window.removeEventListener('focus',refresh);},[dirty,busy,reload]);
 useEffect(()=>{onDirty?.(dirty||busy);},[dirty,busy,onDirty]);
 useEffect(()=>{if(!dirty)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
 function start(r:AssessmentRecord|null){if(busy||(dirty&&!confirm('저장하지 않은 검사 내용을 버릴까요?')))return;setRequestId(crypto.randomUUID());setEditing(r);setTestName(r?.testName||'');setStage(!r||r.status==='발송 전'?'발송 전':r.status==='해석 완료'?'해석 완료':'검사 진행 중');setProjective(null);setExpanded(r?'slot:'+r.id:'new');setDirty(false);setMessage('');}
 function cancel(){if(busy||(dirty&&!confirm('저장하지 않은 내용을 버릴까요?')))return;setEditing(undefined);setProjective(null);setDirty(false);}
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setMessage('');const form=new FormData(e.currentTarget);form.set('manualOnly','1');form.set('clientId',clientId);form.set('requestId',requestId);if(editing){form.set('recordId',editing.id);form.set('updatedAt',editing.updatedAt);}try{const r=await officeFetch('/api/admin/assessments',{method:'POST',body:form});const d=await r.json();if(!r.ok)throw new Error(d.error);setRecords(d.records);onRecordsChange?.(d.records);setEditing(undefined);setDirty(false);await reload();setMessage(d.notice||'검사 기록을 저장했습니다.');}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
 async function action(entry:AssessmentEntry,action:string,extra:object={}){setBusy(true);setMessage('');try{const r=await officeFetch('/api/admin/assessment-hub',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({clientId,key:entry.key,action,...extra})});const d=await r.json();if(!r.ok)throw new Error(d.error);if(entry.source==='slot'){const r=await officeFetch('/api/admin/clients?client='+clientId,{cache:'no-store'});if(!r.ok)throw new Error('내담자 기록을 다시 불러와 주세요.');const clients=await r.json();const next=clients.find((c:{id:string})=>c.id===clientId)?.assessments||[];setRecords(next);onRecordsChange?.(next);}setProjective(null);setDirty(false);await reload();}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
 const fileUrl=(r:AssessmentRecord,kind:string)=>`/api/admin/assessments?clientId=${clientId}&recordId=${r.id}&kind=${kind}`;
 async function showReport(r:AssessmentRecord){const scores=[r.scores,r.note].filter(Boolean).join('\n\n');if(!scores.trim()){setMessage('해석 내용을 먼저 기록해 주세요.');return;}try{const [{assessmentReport},{sealData}]=await Promise.all([import('./AssessmentReport'),import('./AssessmentSeal')]);setPreviewReady(false);setPreview(assessmentReport({...r,clientName,scores},sealData));}catch{setMessage('해석본을 불러오지 못했습니다.');}}
 const recordMap=new Map(records.map(r=>[r.id,r]));
 const visible=entries.filter(e=>!e.deletedAt&&(orderId?e.orderId===orderId:!focusKey||focusKey===e.key));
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
 <label>메모<textarea name="note" rows={3} maxLength={8000} defaultValue={editing?.note||''}/></label>
 </fieldset><div className="assessmentSlotActions"><button type="button" disabled={busy} onClick={cancel}>취소</button><button className="workspacePrimary" disabled={busy}>{busy?'저장 중…':'검사 저장'}</button></div></form>;
 const projectiveForm=()=>projective&&<form className="assessmentSlotForm" onChange={()=>setDirty(true)} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void action(projective,'metadata',{date:f.get('date'),interpretationDate:f.get('interpretationDate'),scheduledDate:f.get('scheduledDate'),updatedAt:projective.updatedAt});}}><b>{projective.testName} 날짜 수정</b><label>검사 실시일<input name="date" type="date" defaultValue={projective.date}/></label><label>실제 해석일<input name="interpretationDate" type="date" defaultValue={projective.manualInterpretationDate}/></label><label>해석 예정일<input name="scheduledDate" type="date" defaultValue={projective.scheduledDate||''}/></label><div className="assessmentSlotActions"><button type="button" disabled={busy} onClick={cancel}>취소</button><button disabled={busy}>저장</button></div></form>;
 return <section className="sessionSection assessmentDrawer" onClickCapture={e=>{if(dirty&&(e.target as HTMLElement).closest('a')&&!confirm('저장하지 않은 검사 내용을 버리고 이동할까요?')){e.preventDefault();e.stopPropagation();}}}>
 {message&&<p className="assessmentMessage" role="status">{message}</p>}
 {<div className="assessmentDrawerBody">
 <div className="assessmentTop"><h3>검사 기록 <small>{visible.length}건</small></h3>{!focusKey&&<button type="button" disabled={!loaded||busy||dirty} onClick={()=>setRegister(true)}>＋ 검사 등록</button>}{register&&<Registration initialClient={clientId} onClose={()=>setRegister(false)} onSaved={async n=>{
 setRegister(false);setMessage(n)
 try{const res=await officeFetch('/api/admin/clients?client='+clientId);if(!res.ok)throw Error();const [c]=await res.json();setRecords(c.assessments);onRecordsChange?.(c.assessments);await reload()}catch{setMessage(n+' · 새로고침해 주세요.')}
 }}/>}</div>
 {editing===null&&editForm()}
 {!loaded?<p>검사 기록을 불러오는 중…</p>:!visible.length?<p className="hubEmpty">등록된 검사가 없습니다.</p>:<div className="assessmentSlots">{visible.map(entry=>{const r=recordMap.get(entry.id);return <article className="assessmentSlot" key={entry.key}><button type="button" className="assessmentExpand" aria-expanded={expanded===entry.key} onClick={()=>{if(dirty||busy)return;setExpanded(expanded===entry.key?'':entry.key);setEditing(undefined);setProjective(null)}}><strong>{entry.testName}</strong><span data-stage={entry.status}>{entry.status}</span><i aria-hidden="true">{expanded===entry.key?'⌃':'⌄'}</i></button>
 {expanded===entry.key&&<div className="assessmentExpanded"><div className="assessmentSlotTitle"><button type="button" disabled={busy||dirty} onClick={()=>{if(entry.source==='slot')r&&start(r);else{setProjective(entry);setEditing(undefined);}}}>기록 수정</button></div>
 <dl className="assessmentDates">{r&&<div><dt>결과 이메일</dt><dd>{r.reportSentDate||'기록 없음'}</dd></div>}<div><dt>{entry.source==='slot'?'발송일':'실시일'}</dt><dd>{entry.date||'—'}</dd></div>{r&&directTest(r.testName)&&<div><dt>실시일</dt><dd>{r.performedDate||'—'}</dd></div>}<div><dt>해석 예정</dt><dd>{entry.appointmentId&&entry.scheduledAt?seoulLocal(entry.scheduledAt).replace('T',' '):entry.scheduledDate||'—'}</dd></div><div><dt>실제 해석일</dt><dd>{entry.interpretationDate||(entry.legacyCompleted?'완료 · 날짜 미입력':'—')}</dd></div></dl>
 {<>{entry.source!=='slot'?<Link href={`/admin/assessments?view=projective&type=${entry.source}&record=${entry.id}&client=${clientId}`}>검사 기록 열기 ↗</Link>:r&&<><div className="assessmentStoredFiles">{r.resultFile&&<a target="_blank" rel="noreferrer" href={fileUrl(r,'result')}>{r.resultFile.name} ↗</a>}{r.summaryFile&&<a target="_blank" rel="noreferrer" href={fileUrl(r,'summary')}>{r.summaryFile.name} ↗</a>}</div>{(r.scores||r.note||r.reaction)&&<details className="assessmentRecordNotes"><summary>해석·상담 기록</summary><p>{r.scores}</p><p>{r.note}</p><p>{r.reaction}</p></details>}<button type="button" className="assessmentReportButton" onClick={()=>void showReport(r)}>해석본 PDF 만들기</button></>}
 <div className="hubActions">{entry.source==='slot'&&['TAT','Rorschach'].includes(entry.testName)&&<Link href={`/admin/assessments?view=projective&type=${entry.testName.toLowerCase()}&client=${clientId}`}>검사 실시 ↗</Link>}{(entry.orderId&&entry.status!=='해석 완료'||['검사 진행 중','해석 예정'].includes(entry.status))&&<Link href={entry.appointmentId?`/admin/calendar?client=${clientId}&appointment=${entry.appointmentId}`:`/admin/calendar?client=${clientId}&interpret=${encodeURIComponent(entry.key)}${entry.scheduledDate?'&new='+entry.scheduledDate:''}`}>{entry.appointmentId?'해석 일정 보기':'해석 일정 등록'}</Link>}<button type="button" disabled={busy||dirty} onClick={()=>{if(confirm(`${entry.testName} · ${entry.date||'날짜 미입력'} 검사 기록을 삭제할까요?${entry.source==='slot'?' 첨부파일':' 반응·질문·그림·메모'}도 함께 삭제되며 복구할 수 없습니다. 사용한 검사지는 재고로 돌아가지 않습니다.`))void action(entry,'delete');}}>삭제</button></div></>}
 {editing?.id===entry.id&&editForm()}{projective?.key===entry.key&&projectiveForm()}
 </div>}</article>;})}</div>}

 </div>}
 {preview&&<div role="dialog" aria-modal="true" aria-label="해석본 PDF 미리보기" className="assessmentPreview"><section><div><strong>해석본 PDF 미리보기</strong><button type="button" disabled={!previewReady} onClick={()=>{previewRef.current?.contentWindow?.focus();previewRef.current?.contentWindow?.print();}}>PDF 저장</button><button type="button" onClick={()=>setPreview(null)}>닫기</button></div><iframe ref={previewRef} title="해석보고서 미리보기" srcDoc={preview} onLoad={()=>setPreviewReady(true)}/></section></div>}
 </section>;
}

