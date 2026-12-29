import {relay} from '../lib/office-relay'
import {alerts} from '../lib/alert-ids'
import {getApplicationStatus} from '../lib/counseling-status'
import {forService} from '../forms/model'
import {selection} from "../prices"
import {catalog,receipt} from "../forms/server";
import {readAnswers} from "../forms/model";
import { admin, validId } from "../lib/tat";
import { supabaseAdminRequest } from "../lib/supabase";
import { currentMember } from "./actions";
import { redirect } from "next/navigation";

export const items = "/rest/v1/member_preview_items";
export async function access(id:string, office:boolean) {
  if (!validId(id)) return false;
  if (!office) return (await currentMember())?.id === id;
  if (!(await admin())) return false;
  const result = await supabaseAdminRequest("/rest/v1/aude_members?select=id&id=eq."+id);
  return !!(await result.json()).length;
}

export async function save(id:string, office:boolean, key:string, data:FormData) {
  "use server";
  if (!await access(id,office) || !validId(key)) redirect("/account");
  const linked=office?(await (await supabaseAdminRequest('/rest/v1/aude_members?select=linked_case&id=eq.'+id)).json())[0]?.linked_case:null
  if(office&&!linked)redirect('/admin/members?member='+id)
  const back = office ? "/admin/clients?client="+linked+"&tab=files" : "/account?desk=1";
  const get = (field:string) => String(data.get(field)??"").trim().slice(0,500);
  const kind = get("kind");
  const entry = {client_id:id, id:key, kind, sender:office?"office":"client"};
  let payload;
  if (kind==="request" && !office && get("age")) {
    const member=await currentMember()
    if(member?.id!==id)redirect("/account")
    const type=get("service")==="개인상담 · 60분"?"counseling":"assessment"
    const selected=selection(get('service'),get('test'))
    if(data.getAll('service').length!==1||data.getAll('test').length>1||(type==='assessment'?!selected:!!get('test')))redirect(back+'&error=input')
    const label=selected?.label||get('service')
    const all=await catalog()
    const docs=[forService(all.find(d=>d.key===type)!,get("service")),all.find(d=>d.key==="privacy")!]
    if(get("versions")!==docs.map(d=>d.rev).join(","))redirect(back+"&error=changed")
    try{
      const answers=readAnswers(docs,data)
      docs[0]={...docs[0],fields:[{id:'selection',type:'안내문',label},...docs[0].fields]}
      const record=receipt(docs,answers,member.name,id,key)
      payload={body:label,details:{region:answers[type+":region"]?.[0],selected,docs,receipt:record,privacyVersion:"forms-"+docs[1].rev,sensitiveConsent:answers["privacy:sensitiveConsent"][0]==="동의",time:[answers[type+":days"].join("·"),answers[type+":time"].join("·"),answers[type+":specific"]?.[0]].filter(Boolean).join(" / "),age:get("age"),reason:answers[type+":reason"]?.[0]||""}}
    }catch{redirect(back+"&error=input")}
  } else if (kind==="file") {
    const file = data.get("file");
    if (!(file instanceof File) || !file.size || file.size>700000 || !/\.(pdf|jpe?g|png)$/i.test(file.name)) redirect(back+"&error=file");
    payload = {body:file.name,details:{category:office?get("category"):"제출 서류"},attachment:Buffer.from(await file.arrayBuffer()).toString("base64")};
  } else redirect(back+"&error=input");
  if(kind==='request'){
    const status=await getApplicationStatus().catch(()=>null)
    if(!status)redirect(back+'&error=status')
    if(!(get('service')==='개인상담 · 60분'?status.counselingOpen:status.assessmentOpen))redirect(back+'&error=capacity')
  }
  try {
    const result=await supabaseAdminRequest(items+"?select=id&on_conflict=id",{method:"POST",headers:{Prefer:"resolution=ignore-duplicates,return=representation"},body:JSON.stringify({...entry,...payload})});
    if(!(await result.json()).length)throw Error('aude_intake_open')
  } catch(e) {
    redirect(back+"&error="+(e instanceof Error&&e.message.includes('aude_intake_open')?'duplicate':'save'))
  }
  if(kind==='request'){
    const label=get("service")==="개인상담 · 60분"?"개인상담":"심리검사"
    const sent=await receiptNotice(id,label).catch(()=>false)
    redirect('/account?saved='+(sent?'received-':'submitted-')+key)
  }
  redirect(back+"&saved="+kind);
}

export async function markReviewed(id:string, ids:string[]) {
  "use server";
  if (!await access(id,true) || !ids.length || !ids.every(validId)) redirect("/admin");
  const path = items+"?client_id=eq."+id+"&sender=eq.client&kind=eq.file&id=in.("+ids.join(",")+")";
  await supabaseAdminRequest(path, {method:"PATCH",body:JSON.stringify({seen:true})});
  redirect("/admin/members?member="+id);
}



async function receiptNotice(id:string,label:string){
 const [m]=await (await supabaseAdminRequest('/rest/v1/aude_members?select=name,phone&id=eq.'+id+'&preview=is.false&withdrawn_at=is.null&phone_verified_at=not.is.null')).json()
 if(!m||!/^010[0-9]{8}$/.test(m.phone)||!m.name||/[\r\n]/.test(m.name))return false
 const message={type:'ATA',to:m.phone,from:'07045071330',customFields:{source:'office'},kakaoOptions:{
  pfId:'KA01PF261222015125790vWiYm6JMt6A',templateId:alerts.received.id,disableSms:true,
  variables:{'#{이름}':m.name,'#{신청항목}':label}
 }}
 const response=await relay('send',{messages:[message]})
 if(!response.ok)return false
 const result=await response.json()
 return !!result.groupInfo?.groupId&&!result.failedMessageList?.length
}
