import {defaults} from '../../forms/model'
import {admin,validId} from '../../lib/tat'
import {supabaseAdminRequest as db} from '../../lib/supabase'
import {redirect} from 'next/navigation'
async function admit(member:string,request:string){
 'use server'
 if(!await admin()||!validId(member)||!validId(request))redirect('/admin')
 const result=await db('/rest/v1/rpc/aude_review_with_session',{method:'POST',body:JSON.stringify({template:defaults.find(d=>d.key==='session'),member_key:member,request_key:request,decision:"등록"})}).then(r=>r.json()).catch(()=>null)
 if(typeof result!=='string'||!validId(result))redirect('/admin/members?member='+member+'&error=admission')
 redirect('/admin/clients?client='+result)
}
export default function Admit({member,request}:{member:string,request:string}){
 return <form action={admit.bind(null,member,request)}><button className="blue">내담자 등록</button></form>
}
