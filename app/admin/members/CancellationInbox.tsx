import {admin,validId} from '../../lib/tat'
import {supabaseAdminRequest as db} from '../../lib/supabase'
import {redirect} from 'next/navigation'
import Link from 'next/link'

async function resolve(id:string,data:FormData){
 'use server'
 if(!await admin()||!validId(id))redirect('/admin')
 const ok=await db('/rest/v1/rpc/aude_resolve_cancel',{method:'POST',body:JSON.stringify({ticket:id,accept:data.get('result')==='accept'})}).then(r=>r.json())
 redirect(ok===true?'/admin/applications':'/admin/applications?error=decision')
}
type Ticket={reason?:string;id:string;member_id:string;target_type:string;target_id:string;requested_at:string}
export default async function CancellationInbox(){
 if(!await admin())return null
 const tickets:Ticket[]=await db('/rest/v1/aude_cancel_inbox?select=*&resolved_at=is.null&order=requested_at.asc&limit=50').then(r=>r.json())
 if(!tickets.length)return null
 const ids=tickets.map(t=>t.target_id).join(',')
 const [members,bookings,requests]=await Promise.all([
  db('/rest/v1/aude_members?select=id,name,case_no,linked_case&id=in.('+tickets.map(t=>t.member_id).join(',')+')'),
  db('/rest/v1/counseling_requests?select=id,start:data->>startAt,kind:data->>kind,state:data->>status,archived:data->>archived&id=in.('+ids+')'),
  db('/rest/v1/member_preview_items?select=id,body&id=in.('+ids+')')
 ].map(async r=>(await r).json()))
 return <section style={{background:'#fff8ed',borderRadius:16,padding:16,marginBlock:12}}>
 <strong>내담자 취소 요청 · {tickets.length}건</strong>
 {tickets.map(t=>{
 const m=members.find((x:{id:string})=>x.id===t.member_id)
 const booking=t.target_type==='appointment'
 const row=(booking?bookings:requests).find((x:{id:string})=>x.id===t.target_id)
 const open=booking&&row?.state==='예약'&&row.archived!=='true'
 return <details key={t.id} style={{paddingBlock:10}}><summary style={{cursor:'pointer'}}>{m?.name} · {m?.case_no} · {booking?row?.kind+' 예약':row?.body+' 신청'} · {new Date(t.requested_at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}</summary>
 <p style={{overflowWrap:"anywhere"}}>취소 사유 · {t.reason||"미입력"}</p>
 {booking&&row?.start&&<p>{new Date(row.start).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})} · {row.state}</p>}
 <p>{booking?'일정관리에서 예약과 환불 여부를 확인한 뒤 처리해 주세요.':'신청 종료 시 기존 예약·결제·상담기록은 유지됩니다.'}</p>
 <form action={resolve.bind(null,t.id)} style={{display:'flex',gap:16,alignItems:'center',flexWrap:'wrap'}}>
 <Link href={booking?'/admin/calendar':'/admin/applications?request='+t.target_id}>상세 확인 ↗</Link>
 <button name="result" value="accept" disabled={!!open}>{booking?'일정 처리 완료':'신청 취소 승인'}</button>
 <button name="result" value="keep">협의 후 유지</button></form></details>
 })}
 </section>
}
