import Queue from './Queue'
import List from './List'
import Link from 'next/link'
import {ChevronRight} from 'lucide-react'
import Profile,{ageLabel} from "./Profile";
import Admit from "./Admit";

import { redirect } from "next/navigation";
import { admin } from "../../lib/tat";
import { supabaseAdminRequest } from "../../lib/supabase";

export type Member = {application?:{id:string;state:string;body:string};linked_case?:string;stage?:string;birth_date?:string;region?:string;gender?:string;case_no:string; id:string; name:string; phone:string;phone_verified_at?:string|null;email?:string|null; created_at:string; preview:boolean};
export default async function Members({searchParams}:{searchParams:Promise<{request?:string;page?:string;tab?:string;q?:string;member?:string;error?:string;saved?:string}>}) {
  const query=await searchParams;
  if(!await admin())redirect('/admin')
  if(!query.member&&(query.tab==='new'||query.tab==='history'))return <Queue fresh={query.tab==='new'} page={Math.max(1,Math.min(10000,Math.floor(Number(query.page)||1)))} request={query.request} error={query.error}/>
  const id=query.member&&/^[a-f0-9-]{36}$/.test(query.member)?query.member:''
  const unread=new Map<string,number>()
  let members:Member[]|null=null
  try{
    const read=async(path:string)=>(await supabaseAdminRequest('/rest/v1/'+path)).json()
    const [list,alerts,status,requests]:[Member[],{client_id:string}[],{id:string;stage:string}[],{client_id:string;id:string;state:string;body:string}[]]=await Promise.all([
      read('aude_members?select=id,name,phone,email,phone_verified_at,created_at,preview,case_no,gender,birth_date,region,linked_case&order=created_at.desc&limit=1000'+(id?'&id=eq.'+id:'')),
      id?[]:read('member_preview_items?select=client_id&kind=neq.request&sender=eq.client&seen=is.false&order=sent_at.desc'),
      id?read('aude_member_progress?select=id,stage&id=eq.'+id):[],
      read('aude_request_queue?select=client_id,id,body,state&order=sent_at.desc,id.desc'+(id?'&client_id=eq.'+id:''))
    ])
    for(const r of alerts)unread.set(r.client_id,(unread.get(r.client_id)||0)+1)
    const applications=new Map(requests.reverse().map(r=>[r.client_id,r]))
    for(const m of list){m.stage=status[0]?.stage;m.application=applications.get(m.id)}
    members=list.sort((a,b)=>Number(unread.has(b.id))-Number(unread.has(a.id)))
  }catch{}
  const selected = members?.find(m=>m.id===query.member);
  if (selected) return <Profile m={selected} tab={query.tab} error={query.error} saved={query.saved}/>
  return <List items={members?.map(member=>({
    id:member.id,code:member.case_no,phone:member.phone,joined:new Date(member.created_at).toLocaleDateString("sv-SE",{timeZone:"Asia/Seoul"}).replaceAll("-","."),name:member.name,preview:member.preview,
    age:[member.gender,ageLabel(member.birth_date)].filter(Boolean).join(' · '),region:member.region||'—',
    action:<>{unread.has(member.id)&&<b>새 소식 {unread.get(member.id)}</b>}
        {member.application?.state==='신규'&&<Link prefetch={false} href={'/admin/members?tab=new&request='+member.application.id}><b>{member.application.body.startsWith('개인상담')?'개인상담':'심리검사'} · 신규</b></Link>}
        {member.linked_case?<Link prefetch={false} href={'/admin/clients?client='+member.linked_case}>내담자 보기 <ChevronRight size={16}/></Link>
        :member.application?['보류','거절'].includes(member.application.state)?<Link prefetch={false} href={'/admin/members?tab=history&request='+member.application.id}>{member.application.state}</Link>:<Admit member={member.id} request={member.application.id}/>: "미신청"}</>
  }))??null}/>
}
