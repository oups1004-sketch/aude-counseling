'use client'
import SettingsTabs from "./SettingsTabs"
import {officePhone,contactEmail} from "../../office-contact"
import {useEffect,useState,type ReactNode} from 'react'
import {ChevronDown,ChevronRight,Building2,Plug,ExternalLink,Video} from 'lucide-react'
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
 useEffect(()=>{
  const c=new AbortController()
  fetch(path,{cache:'no-store',signal:c.signal}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(set).catch(()=>{if(!c.signal.aborted)warn('다시 시도')})
  return ()=>c.abort()
 },[])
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
 return <main className="auSettings" data-office-busy={busy}><SettingsTabs/>
 <section className="auIntake"><h2>신청 접수</h2>
  {(['counselingOpen','assessmentOpen'] as const).map(key=><div className="auLine" key={key}>
 {key==='counselingOpen'?'심리상담':'심리검사'}
 {intake?<><small className="auIntakeState">{intake[key]?'접수 중':'중단'}</small><button role="switch" aria-label={key==='counselingOpen'?'심리상담 접수':'심리검사 접수'} aria-checked={intake[key]} disabled={busy} onClick={()=>intakeRequest(key)}/></>:<small>{busy?'조회 중':'미확인'}</small>}</div>)}
 {error&&<button onClick={()=>intakeRequest()}>{error}</button>}
 </section>
 <Fold title={<><Building2/>센터 정보</>}>
 <div className="auLine">센터명<span>아우데 심리상담센터</span></div>
 <div className="auLine">대표전화<span>{officePhone}</span></div>
 <div className="auLine">이메일<span>{contactEmail}</span></div>
 </Fold>
 <Fold title={<><Plug/>외부 서비스</>}>
 <a className="auLine auSettingLink" href="/admin/meet"><Video size={18}/>Google Meet 계정 설정<ChevronRight size={16}/></a>
 {[
 ['Google Cloud','https://console.cloud.google.com/'],['PayApp','https://payapp.kr'],['SOLAPI 충전','https://console.solapi.com/balance'],['Vercel','https://vercel.com/dashboard'],['Supabase','https://supabase.com/dashboard/project/dgojwpkctkoqdvsdtktn'],['스마일서브','https://www.iwinv.kr']
 ].map(([name,url])=><a key={name} className="auLine auSettingLink" href={url} target="_blank" rel="noreferrer">{name}<ExternalLink size={15}/></a>)}
 </Fold>
 </main>
}
