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
export type Packet={id:string,client_id:string,created_at:string,titles:string,signed_at:string|null,docs:Doc[],receipt:Receipt|null}
export async function listPackets(id?:string):Promise<Packet[]>{
 if(!id&&!await admin())return []
 return (await db(packets+'?select=id,client_id,titles,created_at,signed_at&order=created_at.desc'+(id?'&client_id=eq.'+id:'&limit=200'))).json()
}
export async function send(id:string,data:FormData){
 'use server'
 if(!await access(id,true))throw Error()
 const chosen=data.getAll('forms')
 const docs=(await catalog()).filter(d=>!linked.includes(d.key)&&chosen.includes(d.key)).map(d=>({...d,fields:d.fields.filter(f=>!f.video||data.has('video'))}))
 if(!docs.length||docs.some(d=>!d.fields.length))redirect('/admin/members?member='+id+'&error=input')
 await db(packets,{method:'POST',body:JSON.stringify({client_id:id,docs,titles:docs.map(d=>d.title).join(' · ')})})
 redirect('/admin/members?member='+id+'&saved=forms#papers')
}
export async function packet(id:string,client:string,office:boolean){
 if(!id||!client||!validId(id)||!await access(client,office))return null
 const rows:Packet[]=await (await db(packets+'?id=eq.'+id+'&client_id=eq.'+client)).json()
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
 const saved=await db(packets+'?id=eq.'+id+'&client_id=eq.'+member.id+'&signed_at=is.null',{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({receipt:r,signed_at:r.at})})
 if(!(await saved.json()).length)redirect('/account#papers')
 redirect('/forms?id='+id+'&member='+member.id)
}
