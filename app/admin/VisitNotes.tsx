'use client'
import {useState,useEffect,type FormEvent} from 'react'
import {officeFetch} from './officeData'
import {seoulLocal,type OperationRow} from '../lib/operations-model'
import {ChevronLeft,ChevronRight,PenLine} from 'lucide-react'

type Note={id:string;sessionNo:number;date:string;summary:string;nextPlan:string}
export function completedFor(row:OperationRow,rows:OperationRow[]){
 return rows.filter(r=>r.data.clientId===row.data.clientId&&r.data.type==='aude-appointment'&&r.data.kind==='개인상담'&&!r.data.archived&&r.data.status==='완료'&&r.data.startAt)
 .sort((a,b)=>Date.parse(a.data.startAt!)-Date.parse(b.data.startAt!))
}
export default function VisitNotes({row,rows,move,leave,lock}:{row:OperationRow;rows:OperationRow[];move:(r:OperationRow)=>void;leave:()=>boolean;lock:(state:'busy'|'dirty'|'clean')=>void}){
 const [notes,setNotes]=useState<Note[]|null>(null),[error,setError]=useState(''),[edit,setEdit]=useState(false),[saving,setSaving]=useState(false)
 const d=row.data,visits=completedFor(row,rows),index=visits.findIndex(r=>r.id===row.id)
 const time=seoulLocal(d.startAt!),date=time.slice(0,10)
 const matches=notes?.filter(n=>n.sessionNo===d.sessionNo)||[]
 const note=matches[0]
 const mismatch=!d.sessionNo||matches.length>1||!!note&&note.date!==date||visits.some(r=>r.id!==row.id&&r.data.sessionNo===d.sessionNo)
 useEffect(()=>{
  let active=true
  officeFetch('/api/admin/clients?client='+d.clientId,{cache:'no-store'}).then(async res=>{
   if(!res.ok)throw Error()
   const client=(await res.json()).find((c:{id:string})=>c.id===d.clientId)
   if(!Array.isArray(client?.sessions))throw Error()
   if(active)setNotes(client.sessions)
  }).catch(()=>{if(active)setError('기록을 불러오지 못했어요. 다시 열어 주세요.')})
  return ()=>{active=false}
 },[d.clientId])
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  if(saving||mismatch||!notes)return
  const values=Object.fromEntries(new FormData(e.currentTarget))
  setSaving(true);lock('busy');setError('')
  try{
   const res=await officeFetch('/api/admin/clients',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:d.clientId,session:{...values,date,sessionNo:d.sessionNo,...(note?{id:note.id,previous:note}:{})}})})
   const result=await res.json()
   if(!res.ok||!result.session)throw Error(result.error||'저장하지 못했어요.')
   setNotes([...notes.filter(n=>n.id!==note?.id),result.session]);setEdit(false);lock('clean')
  }catch(e){lock('dirty');setError(e instanceof Error?e.message:'저장하지 못했어요.')}
  finally{setSaving(false)}
 }
 return <div className="visitNotes">
  <div className="visitPager">
   <button disabled={saving||index<=0} onClick={()=>{if(leave())move(visits[index-1])}}><ChevronLeft size={17}/>이전 회기</button>
   <strong>{d.sessionNo?d.sessionNo+'회기':'개인상담'}</strong>
   <button disabled={saving||index<0||index>=visits.length-1} onClick={()=>{if(leave())move(visits[index+1])}}>다음 회기<ChevronRight size={17}/></button>
  </div>
  <p className="visitStamp">{date.replaceAll('-','. ')} · {time.slice(11)} · {d.duration}분</p>
  {error&&<p role="alert">{error}</p>}
  {!notes?!error&&<p>기록을 불러오는 중…</p>:mismatch?<p>회기 번호나 날짜를 확인해 주세요. <a href={'/admin/clients?client='+d.clientId+'&tab=상담기록'}>내담자 기록 열기</a></p>:edit||!note?
  <form onSubmit={save} onChange={()=>lock('dirty')}>
   <label>회기 요약<textarea required maxLength={8000} rows={6} name="summary" defaultValue={note?.summary}/></label>
   <label>다음 회기 계획<textarea maxLength={4000} rows={3} name="nextPlan" defaultValue={note?.nextPlan}/></label>
   <footer>{note&&<button disabled={saving} type="button" onClick={()=>{if(leave()){setEdit(false);setError('')}}}>취소</button>}<button className="visitSave" disabled={saving}>{saving?'저장 중…':note?'수정 저장':'회기 저장'}</button></footer>
  </form>:<><article><h3>회기 요약</h3><p>{note.summary}</p>{note.nextPlan&&<><h3>다음 회기 계획</h3><p>{note.nextPlan}</p></>}</article>
  <footer><button onClick={()=>setEdit(true)}><PenLine size={15}/>기록 수정</button></footer></>}
 </div>
}
