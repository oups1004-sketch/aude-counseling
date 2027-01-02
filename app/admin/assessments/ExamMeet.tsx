'use client'
import {useState} from 'react'
export default function ExamMeet({client}:{client:string}){
 const [links,set]=useState<{url:string,start:string}[]>(),[message,say]=useState('')
 async function load(){
  say('조회 중…')
  try{
   const r=await fetch('/api/admin/system?id=exam&client='+encodeURIComponent(client),{cache:'no-store'})
   if(!r.ok)throw Error()
   const data=await r.json()
   set(data);say(data.length?'':'연결된 검사 일정 없음')
  }catch{say('조회 실패')}
 }
 return <div><button type="button" disabled={message==='조회 중…'} onClick={load}>Google Meet</button>
 <small role="status">{message}</small>
 {links?.map(l=><a key={l.start+l.url} href={l.url} target="_blank" rel="noopener noreferrer">
 {new Date(l.start).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})} 입장 ↗</a>)}</div>
}