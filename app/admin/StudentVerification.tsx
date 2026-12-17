'use client';
import Attachment from '../Attachment'
import { officeFetch } from "./officeData";
import { useEffect, useRef, useState } from 'react';
import type { StudentVerification as Verification } from '../lib/student-verification';
export default function StudentVerification({clientId,value,onSaved,onDirty,onBusy}:{clientId:string;value:Verification|null;onSaved:(v:Verification|null)=>void;onDirty:(v:boolean)=>void;onBusy:(v:boolean)=>void}) {
  const [kindReset,reset]=useState(0)
  const [editing,edit]=useState(false)
  const [kind,setKind]=useState(value?.kind || '대학생');
  const [file,setFile]=useState<File|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const input=useRef<HTMLInputElement>(null);
  const dirty=!!file || (!!value && kind!==value.kind);
  useEffect(()=>{onDirty(dirty);},[dirty,onDirty]);
  useEffect(()=>{if(!dirty)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
  async function save(revoke=false) {
    if(busy)return;
    if(revoke&&!confirm('학생 인증을 해제하고 첨부서류를 삭제할까요? 기존 상담 금액은 유지됩니다.'))return;
    setBusy(true);onBusy(true);setError('');setNotice('');
    try {
      const f=new FormData();f.set('clientId',clientId);f.set('updatedAt',value?.updatedAt||'');f.set('kind',kind);if(file)f.set('file',file);if(revoke)f.set('action','revoke');
      const r=await officeFetch('/api/admin/student-verification',{method:'POST',body:f}),d=await r.json();if(!r.ok)throw new Error(d.error);
      onSaved(d.verification);edit(false);setKind(d.verification?.kind||'대학생');setFile(null);if(input.current)input.current.value='';setNotice(revoke?'인증을 해제했습니다.':'학생 인증을 등록했습니다.');
    } catch(e){setError((e as Error).message);}finally{setBusy(false);onBusy(false);}
  }
  return <section className="studentVerification">
  <div className="studentHeading"><h3>학생 인증</h3>
  {value&&<><span className="studentBadge">{value.kind} ✓</span><a href={'/api/admin/student-verification?clientId='+clientId}>증빙서류 보기</a>
  {!editing&&<button type="button" onClick={()=>edit(true)}>변경</button>}</>}</div>
  {(!value||editing)&&<fieldset disabled={busy}>
   <div className="studentKinds">{(['대학생','대학원생'] as const).map(v=><button type="button" key={v} aria-pressed={kind===v} onClick={()=>setKind(v)}>{v}</button>)}</div>
   <Attachment key={kindReset} inputRef={input} caption="증빙서류 첨부" hint="3MB 이하" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={e=>{
     setError('');setNotice('')
     const f=e.target.files?.[0]||null
     if(f&&f.size>3145728){setError('서류는 3MB 이하로 첨부해 주세요.');e.target.value='';setFile(null)}else setFile(f)
   }}/>
   <div className="studentActions">
   {value&&<button type="button" onClick={()=>void save(true)}>인증 해제</button>}
   {(editing||dirty)&&<button type="button" onClick={()=>{edit(false);reset(n=>n+1);setFile(null);setKind(value?.kind||'대학생');setError('');if(input.current)input.current.value='';}}>취소</button>}
   <button type="button" className="studentSave" disabled={!file} onClick={()=>void save()}>{busy?'저장 중…':value?'저장':'등록'}</button></div>
  </fieldset>}
  {error&&<p role="alert">{error}</p>}{notice&&<span className="sr-only" style={{position:'absolute',clipPath:'inset(50%)'}} role="status">{notice}</span>}
  </section>
}
