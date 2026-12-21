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
  const back = office ? "/admin/clients?client="+linked+"&tab=papers" : "/account?desk=1";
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
    await supabaseAdminRequest(items+"?on_conflict=id",{method:"POST",headers:{Prefer:"resolution=ignore-duplicates"},body:JSON.stringify({...entry,...payload})});
  } catch {redirect(back+"&error=save");}
  redirect(back+"&saved="+kind);
}

export async function markReviewed(id:string, ids:string[]) {
  "use server";
  if (!await access(id,true) || !ids.length || !ids.every(validId)) redirect("/admin");
  const path = items+"?client_id=eq."+id+"&sender=eq.client&kind=eq.file&id=in.("+ids.join(",")+")";
  await supabaseAdminRequest(path, {method:"PATCH",body:JSON.stringify({seen:true})});
  redirect("/admin/members?member="+id);
}

