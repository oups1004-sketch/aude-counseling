'use client'
import {useState,type ReactNode} from 'react'
import {ChevronDown,SlidersHorizontal,Plug,Users} from 'lucide-react'
import type {Intake} from '../../intake'
import './settings.css'

function Fold({title,side,children,onOpen}:{title:ReactNode,side?:string,children:ReactNode,onOpen?:()=>void}){
 const [open,toggle]=useState(false)
 return <section><button className="auFold" aria-expanded={open} onClick={()=>{if(!open)onOpen?.();toggle(!open)}}>
 {title}<small>{side}</small><ChevronDown size={17}/></button>
 <div className="auSlide" inert={!open}><div>{children}</div></div></section>
}
const path='/api/admin/counseling-status'
export default function Settings(){
 const [intake,set]=useState<Intake>(),[busy,wait]=useState(false),[error,warn]=useState('')
 async function intakeRequest(key?:'assessmentOpen'|'counselingOpen'){
  if(busy)return
  wait(true);warn('')
  try{
   const r=await fetch(path,{cache:'no-store'})
   if(!r.ok)throw Error()
   const current:Intake=await r.json()
   if(!key||!intake||current[key]!==intake[key])return set(current)
   const result=await fetch(path,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({...current,[key]:!current[key]})})
   if(!result.ok)throw Error()
   set(await result.json())
  }catch{warn('다시 시도해 주세요')}finally{wait(false)}
 }
 return <main className="auSettings"><h1>설정</h1>
 <Fold title={<><SlidersHorizontal/>신청 접수</>} onOpen={()=>void intakeRequest()}>
 {(['counselingOpen','assessmentOpen'] as const).map(key=><div className="auLine" key={key}>
 {key==='counselingOpen'?'심리상담':'심리검사'}
 {intake&&<button role="switch" aria-label={key==='counselingOpen'?'심리상담 접수':'심리검사 접수'} aria-checked={intake[key]} disabled={busy} onClick={()=>intakeRequest(key)}/>}</div>)}
 {error&&<button onClick={()=>intakeRequest()}>{error}</button>}
 </Fold>
 <Fold title={<><Plug/>외부 서비스 연동</>}>
 <div className="auLine"><a href="/admin/meet">Google Meet 계정 설정 ↗</a></div>
 <div className="auLine"><a href="https://console.cloud.google.com/" target="_blank" rel="noopener noreferrer">Google Cloud ↗</a></div>
 <div className="auLine"><a href="/admin/system">시스템 현황 ↗</a></div>
 </Fold>
 <Fold title={<><Users/>구성원 및 권한</>}><div className="auLine">센터장<small>관리자</small></div></Fold>
 </main>
}