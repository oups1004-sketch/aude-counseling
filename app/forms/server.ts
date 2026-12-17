import {recipient,deliver} from "./delivery"
import {supabaseAdminRequest as db} from '../lib/supabase'
import {admin,digest,validId} from '../lib/tat'
import {access,items} from '../account/desk-data'
import {currentMember} from '../account/actions'
import {defaults,linked,validate,readAnswers,type Doc,type Answers,type Receipt} from './model'
import {redirect} from 'next/navigation'
const base='/rest/v1/aude_form_',versions=base+'versions',packets=base+'packets'
export async function catalog(){
 const map=new Map(defaults.map(d=>[d.key,d]))
 const rows:{doc:Doc}[]=await (await db(base+'current?select=doc')).json()
 for(const {doc} of rows)if((map.get(doc.key)?.rev||0)<doc.rev)map.set(doc.key,doc)
 return Array.from(map.values()).filter(d=>!d.hidden)
}
export async function publish(doc:Doc){
 'use server'
 if(!await admin())throw Error()
 validate(doc)
 const next={...doc,rev:doc.rev+1}
 await db(versions,{method:'POST',body:JSON.stringify({key:doc.key,rev:next.rev,doc:next})})
 return next
}
export type Packet={delivery?:string;id:string,client_id:string,created_at:string,titles:string,signed_at:string|null,docs:Doc[],receipt:Receipt|null}
export async function listPackets(id?:string):Promise<Packet[]>{
 if(!id&&!await admin())return []
 return (await db(packets+'?select=id,client_id,titles,created_at,signed_at,delivery&cancelled_at=is.null&order=created_at.desc'+(id?'&client_id=eq.'+id:'&limit=200'))).json()
}
export async function send(id:string,data:FormData){
 'use server'
 if(!await access(id,true))throw Error()
 const [linkedMember]=await (await db('/rest/v1/aude_members?select=linked_case&id=eq.'+id+'&linked_case=not.is.null')).json()
 if(!linkedMember)redirect('/admin/members?member='+id)
 const back='/admin/clients?client='+linkedMember.linked_case+'&tab=papers'
 const mode=String(data.get('mode')),message=String(data.get('message')||'').trim()
 const m=await recipient(id)
 if(!['email','kakao','room'].includes(mode)||mode==='email'&&(!m.ready.email||!message||message.length>900)||mode==='kakao'&&!m.ready.kakao)redirect(back+'&error=input')
 const retry=String(data.get('retry')||'')
 let ref=retry
 if(retry){
 const p=await packet(retry,id,true)
 if(!p||p.signed_at||mode==='room')redirect(back+'&error=input')
 }else{
 const chosen=data.getAll('forms')
 const docs=(await catalog()).filter(d=>!linked.includes(d.key)&&chosen.includes(d.key)).map(d=>({...d,fields:d.fields.filter(f=>!f.video||data.has('video'))}))
 if(!docs.length||docs.some(d=>!d.fields.length))redirect(back+'&error=input')
 ref=crypto.randomUUID()
 await db(packets,{method:'POST',body:JSON.stringify({id:ref,client_id:id,docs,titles:docs.map(d=>d.title).join(' · ')})})
 }
 if(mode!=='room'){
 const ok=await deliver(m,mode,message,retry?crypto.randomUUID():ref).catch(()=>false)
 const delivery=(mode==='email'?'이메일':'알림톡')+(ok?' 발송 접수':' 발송 미확인 · 내 상담실 등록됨')
 await db(packets+'?client_id=eq.'+id+'&id=eq.'+ref+'&signed_at=is.null',{method:'PATCH',body:JSON.stringify({delivery})})
 }
 redirect(back+'#papers')
}
export async function cancel(id:string,ref:string){
 'use server'
 if(!validId(ref)||!await access(id,true))throw Error()
 await db(packets+'?client_id=eq.'+id+'&id=eq.'+ref+'&signed_at=is.null&cancelled_at=is.null',{method:'PATCH',body:JSON.stringify({cancelled_at:new Date().toISOString()})})
 redirect('/admin/members?member='+id+'&tab=papers')
}
export async function packet(id:string,client:string,office:boolean){
 if(!id||!client||!validId(id)||!await access(client,office))return null
 const rows:Packet[]=await (await db(packets+'?cancelled_at=is.null&id=eq.'+id+'&client_id=eq.'+client)).json()
 return rows[0]
}
export async function application(id:string,client:string,office:boolean):Promise<Packet|null>{
 if(!id||!client||!validId(id)||!await access(client,office))return null
 const [r]=await (await db(items+'?select=details,body,sent_at&kind=eq.request&id=eq.'+id+'&client_id=eq.'+client)).json()
 return r?.details.receipt?{docs:r.details.docs,receipt:r.details.receipt,id,client_id:client,created_at:r.sent_at,signed_at:r.sent_at,titles:r.body}:null
}
export function receipt(docs:Doc[],answers:Answers,name:string,member:string,ref:string,ink=''){
 const record={name,member,ref,at:new Date().toISOString(),answers,ink}
 return {...record,hash:digest(JSON.stringify({docs,...record}))}
}
export async function complete(id:string,data:FormData){
 'use server'
 const member=await currentMember()
 if(!member)redirect('/account')
 const p=await packet(id,member.id,false)
 if(!p||p.receipt)redirect('/account#papers')
 const ink=String(data.get('ink')||'')
 if(p.docs.some(d=>d.sign)&&(!/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(ink)||ink.length<400||ink.length>160000||!data.has('confirm')))throw Error('서명을 확인하세요.')
 const r=receipt(p.docs,readAnswers(p.docs,data),member.name,member.id,id,ink)
 const saved=await db(packets+'?cancelled_at=is.null&id=eq.'+id+'&client_id=eq.'+member.id+'&signed_at=is.null',{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({receipt:r,signed_at:r.at})})
 if(!(await saved.json()).length)redirect('/account#papers')
 redirect('/forms?id='+id+'&member='+member.id)
}
