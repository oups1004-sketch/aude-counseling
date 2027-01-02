'use client'
import {useState,type ReactNode} from 'react'
import {ChevronDown,SlidersHorizontal,Server,Users,RefreshCw} from 'lucide-react'
import type {Intake} from '../../intake'
import './settings.css'

const services=[
 ['vercel','Vercel','https://vercel.com/dashboard'],
 ['db','Supabase','https://supabase.com/dashboard'],
 ['server','스마일서브','https://www.iwinv.kr'],
 ['google','Google Meet','/admin/meet'],
 ['pay','PayApp','https://payapp.kr'],
 ['sms','SOLAPI','https://solapi.com'],
 ['manual','제로콜','']
]
function Fold({title,side,children,onOpen}:{title:ReactNode,side?:string,children:ReactNode,onOpen?:()=>void}){
 const [open,toggle]=useState(false)
 return <section><button className="auFold" aria-expanded={open} onClick={()=>{if(!open)onOpen?.();toggle(!open)}}>
 {title}<small>{side}</small><ChevronDown size={17}/></button>
 <div className="auSlide" inert={!open}><div>{children}</div></div></section>
}
const path='/api/admin/counseling-status'
type Reading={time:number,label:string,detail?:string}
export default function Settings(){
 const [intake,set]=useState<Intake>(),[busy,wait]=useState(false),[error,warn]=useState('')
 const [values,save]=useState<Record<string,Reading>>({}),[loading,spin]=useState<Record<string,boolean>>({})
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
 async function check(id:string,refresh=false){
  if(id==='manual'||loading[id])return
  spin(v=>({...v,[id]:true}))
  try{
   const r=await fetch('/api/admin/system?id='+id+(refresh?'&refresh=1':''),{cache:'no-store',signal:AbortSignal.timeout(14000)})
   if(!r.ok)throw Error()
   const data=await r.json()
   save(v=>({...v,[id]:data}))
  }catch{save(v=>({...v,[id]:{time:Date.now(),label:'확인 불가'}}))}
  finally{spin(v=>({...v,[id]:false}))}
 }
 const count=Object.keys(values).length
 const issues=Object.values(values).filter(v=>/미연결|불가|필요|비활성|ERROR|CANCELED/.test(v.label)).length
 return <main className="auSettings"><h1>설정</h1>
 <Fold title={<><SlidersHorizontal/>신청 접수</>} onOpen={()=>void intakeRequest()}>
 {(['counselingOpen','assessmentOpen'] as const).map(key=><div className="auLine" key={key}>
 {key==='counselingOpen'?'심리상담':'심리검사'}
 {intake&&<button role="switch" aria-label={key==='counselingOpen'?'심리상담 접수':'심리검사 접수'} aria-checked={intake[key]} disabled={busy} onClick={()=>intakeRequest(key)}/>}</div>)}
 {error&&<button onClick={()=>intakeRequest()}>{error}</button>}
 </Fold>
 <Fold title={<><Server/>외부 서비스</>} side={count?'조회 '+count+' · 확인 필요 '+issues:''}>
 {services.map(([id,name,url])=>{
  const data=values[id]
  return <Fold key={id} title={name} side={loading[id]?'조회 중':id==='manual'?'수동 관리':data?.label} onOpen={()=>void check(id)}>
  <div className="auLine">
   {url?<a href={url} target="_blank" rel="noopener noreferrer">{id==='google'?'계정 설정':'관리 페이지'} ↗</a>:<span>센터 대표번호</span>}
   {id==='google'&&<a href="https://console.cloud.google.com/" target="_blank" rel="noopener noreferrer">Cloud ↗</a>}
   {id!=='manual'&&<button disabled={loading[id]} aria-label={name+' 새로고침'} onClick={()=>check(id,true)}><RefreshCw size={15}/></button>}
  </div>
  {data&&<div className="auLine"><small>{data.detail}</small><small>조회 {new Date(data.time).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}</small></div>}
  </Fold>
 })}
 </Fold>
 <Fold title={<><Users/>구성원 및 권한</>}><div className="auLine">센터장<small>관리자</small></div></Fold>
 </main>
}