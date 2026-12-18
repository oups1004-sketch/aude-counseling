import Queue from './Queue'
import List from './List'
import Link from 'next/link'
import {ChevronRight} from 'lucide-react'
import Profile,{ageLabel} from "./Profile";
import Admit from "./Admit";

import { redirect } from "next/navigation";
import { admin,validId } from "../../lib/tat";
import { supabaseAdminRequest } from "../../lib/supabase";

export type Member = {delivery_email?:string|null;withdrawn_at?:string;application?:{id:string;state:string;body:string};linked_case?:string;stage?:string;birth_date?:string;region?:string;gender?:string;case_no:string; id:string; name:string; phone:string;phone_verified_at?:string|null;email?:string|null; created_at:string; preview:boolean};
export default async function Members({searchParams}:{searchParams:Promise<{request?:string;page?:string;tab?:string;q?:string;member?:string;error?:string;saved?:string}>}) {
  const query=await searchParams;
  if(!await admin())redirect('/admin')
  if(!query.member&&(query.request||query.tab))redirect('/admin/applications?'+new URLSearchParams({...(query.request?{request:query.request}:{}),...(query.tab==='new'?{tab:'new'}:{}),...(query.error?{error:query.error}:{})}))
  const id=query.member&&/^[a-f0-9-]{36}$/.test(query.member)?query.member:''
  const unread=new Map<string,number>()
  let members:Member[]|null=null
  try{
    const read=async(path:string)=>(await supabaseAdminRequest('/rest/v1/'+path)).json()
    const [list,alerts,status,requests]:[Member[],{client_id:string}[],{id:string;stage:string}[],{client_id:string;id:string;state:string;body:string}[]]=await Promise.all([
      read('aude_members?select=id,name,phone,'+(id?'email,delivery_email,phone_verified_at,':'')+'created_at,preview,case_no,gender,birth_date,region,linked_case,withdrawn_at&order=created_at.desc&limit=1000'+(id?'&id=eq.'+id:'')),
      [],
      id?read('aude_member_progress?select=id,stage&id=eq.'+id):[],
      id?read('aude_request_queue?select=client_id,id,body,state&order=sent_at.desc,id.desc&client_id=eq.'+id):[]
    ])
    for(const r of alerts)unread.set(r.client_id,(unread.get(r.client_id)||0)+1)
    const applications=new Map([...requests].reverse().map(r=>[r.client_id,r]))
    for(const r of requests.filter(x=>x.state==='신규').reverse())applications.set(r.client_id,r)
    for(const m of list){m.stage=status[0]?.stage;m.application=applications.get(m.id)}
    const wanted=({new:'신규',pending:'확인',hold:'보류'} as Record<string,string>)[query.tab||'']
    members=list
  }catch{}
  const selected = members?.find(m=>m.id===query.member);
  if (selected) return <Profile m={selected} tab={query.tab} error={query.error} saved={query.saved}/>
  return <List openAction={openMember} tab={query.tab} items={members?.map(member=>({
    withdrawn:!!member.withdrawn_at,gender:member.gender,birth:member.birth_date,id:member.id,code:member.case_no,phone:member.phone,joined:new Date(member.created_at).toLocaleDateString("sv-SE",{timeZone:"Asia/Seoul"}).replaceAll("-","."),name:member.name,preview:member.preview,
    age:[member.gender,ageLabel(member.birth_date)].filter(Boolean).join(' · '),region:member.region||'—',
    action:<>
        
        {member.linked_case?<Link prefetch={false} href={'/admin/clients?client='+member.linked_case}>내담자 보기 <ChevronRight size={16}/></Link>
        :null}</>
  }))??null}/>
}


async function openMember(id:string){
 'use server'
 if(!validId(id)||!await admin())redirect('/admin')
 const read=async (path:string)=>(await supabaseAdminRequest('/rest/v1/'+path)).json()
 const [members,progress,requests]=await Promise.all([
  read('aude_members?select=id,name,phone,email,delivery_email,phone_verified_at,created_at,preview,case_no,gender,birth_date,region,linked_case,withdrawn_at&id=eq.'+id),
  read('aude_member_progress?select=stage&id=eq.'+id),
  read('aude_request_queue?select=id,state,body&client_id=eq.'+id+'&order=sent_at.desc,id.desc&limit=1')
 ])
 const m=members[0]
 if(!m)return <p>회원 정보를 찾지 못했습니다.</p>
 return <Profile m={{...m,stage:progress[0]?.stage,application:requests[0]}} embedded/>
}
