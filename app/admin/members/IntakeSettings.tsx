'use client'
import {useEffect,useRef,useState} from 'react'
import {Settings2} from 'lucide-react'
import {closed,notices,type Intake} from '../../intake'
const path='/api/admin/counseling-status'
export default function IntakeSettings(){
 const modal=useRef<HTMLDialogElement>(null)
 const [saved,set]=useState<Intake>(),[draft,edit]=useState<Intake>(),[busy,wait]=useState(false),[error,warn]=useState('')
 useEffect(()=>{
  const controller=new AbortController()
  fetch(path,{cache:'no-store',signal:controller.signal}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(set).catch(()=>{})
  return()=>controller.abort()
 },[])
 async function open(){
  modal.current?.showModal();warn('');edit(undefined);wait(true)
  try{const r=await fetch(path,{cache:'no-store'});if(!r.ok)throw Error()
   const current=await r.json();set(current);edit(current)
  }catch{warn('접수 상태를 불러오지 못했어요. 다시 시도해 주세요.')}finally{wait(false)}
 }
 async function save(){
  if(!draft||busy)return
  wait(true);warn('')
  try{
   const r=await fetch(path,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(draft)})
   if(!r.ok)throw Error()
   set(await r.json());modal.current?.close()
  }catch{warn('저장하지 못했어요. 다시 시도해 주세요.')}finally{wait(false)}
 }
 return <div className="officeIntakeControl">
 {saved&&closed(saved)&&<small role="status">{closed(saved)}</small>}
 <button type="button" disabled={busy} onClick={open}><Settings2 size={17}/>접수 설정</button>
 <dialog className="intakeSheet" ref={modal} aria-labelledby="intakeTitle" onCancel={e=>{if(busy)e.preventDefault()}}>
 <h2 id="intakeTitle">접수 설정</h2>
 <p>신규 신청에만 적용돼요. 기존 예약과 대화는 그대로 유지됩니다.</p>
 {draft?<>
 {(['counselingOpen','assessmentOpen'] as const).map((key,i)=>{
 const label=i?'심리검사':'개인상담'
 return <button type="button" className="intakeSwitch" key={key} role="switch" aria-checked={draft[key]} aria-label={label+' 접수'} disabled={busy} onClick={()=>edit({...draft,[key]:!draft[key]})}>{label}<span>{draft[key]?'접수 중':'접수 마감'}</span><i/></button>
 })}
 <details><summary>마감 안내 문구 편집</summary><p>비워 두면 기본 문구가 표시돼요.</p>
 {(['counseling','assessment','both'] as const).map((k,i)=><label key={k}>{['개인상담','심리검사','전체 마감'][i]}<textarea maxLength={200} disabled={busy} rows={3} placeholder={notices[k]} value={draft[k]} onChange={e=>edit({...draft,[k]:e.target.value})}/></label>)}</details></>:busy&&<p>확인 중…</p>}
 {error&&<p role="alert">{error}</p>}
 <footer><button disabled={busy} onClick={()=>modal.current?.close()}>취소</button><button disabled={!draft||busy} onClick={save}>{busy&&draft?'저장 중…':'변경사항 저장'}</button></footer>
 </dialog></div>
}
