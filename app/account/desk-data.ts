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
    const all=await catalog()
    const docs=[all.find(d=>d.key===type)!,all.find(d=>d.key==="privacy")!]
    if(get("versions")!==docs.map(d=>d.rev).join(","))redirect(back+"&error=changed")
    try{
      const answers=readAnswers(docs,data)
      const record=receipt(docs,answers,member.name,id,key)
      payload={body:[get("service"),get("test")].filter(Boolean).join(" · "),details:{docs,receipt:record,privacyVersion:"forms-"+docs[1].rev,sensitiveConsent:answers["privacy:sensitiveConsent"][0]==="동의",time:answers[type+":time"][0],age:get("age"),student:data.has("student"),reason:answers[type+":reason"]?.[0]||""}}
    }catch{redirect(back+"&error=input")}
  } else if (kind==="booking" && office) {
    if(!validId(get("requestId"))) redirect(back+"&error=booking");
    const match=await supabaseAdminRequest(items+"?select=id&client_id=eq."+id+"&kind=eq.request&id=eq."+get("requestId"));
    if(!(await match.json()).length) redirect(back+"&error=booking");
    const start = Date.parse(get("start")+":00+09:00");
    const link = get("link");
    if (!(start>Date.now()) || !/^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(link)) redirect(back+"&error=booking");
    payload = {body:get("service"),details:{requestId:get("requestId"),start:new Date(start).toISOString(),link,amount:get("amount")}};
  } else if(kind==="verifyStudent" && office && data.has("verified") && validId(get("fileId"))){
    const response=await supabaseAdminRequest(items+"?client_id=eq."+id+"&id=eq."+get("fileId")+"&kind=eq.file&sender=eq.client&details->>category=eq."+encodeURIComponent("재학증명서"),{
      method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({body:"재학 확인",attachment:null,seen:true,details:{category:"학생 인증 완료",verifiedAt:new Date().toISOString()}})});
    if(!(await response.json()).length) redirect(back+"&error=file");
    redirect(back+"&saved=verified");
  } else if (kind==="file") {
    const file = data.get("file");
    if (!(file instanceof File) || !file.size || file.size>700000 || !/\.(pdf|jpe?g|png)$/i.test(file.name)) redirect(back+"&error=file");
    payload = {body:file.name,details:{category:office?get("category"):get("category")==="재학증명서"?"재학증명서":"제출 서류"},attachment:Buffer.from(await file.arrayBuffer()).toString("base64")};
  } else redirect(back+"&error=input");
  try {
    await supabaseAdminRequest(items+"?on_conflict=id",{method:"POST",headers:{Prefer:"resolution=ignore-duplicates"},body:JSON.stringify({...entry,...payload})});
  } catch {redirect(back+"&error=save");}
  redirect(back+"&saved="+kind);
}

export async function markReviewed(id:string, ids:string[]) {
  "use server";
  if (!await access(id,true) || !ids.length || !ids.every(validId)) redirect("/admin");
  const path = items+"?client_id=eq."+id+"&sender=eq.client&kind=in.(request,file)&id=in.("+ids.join(",")+")";
  await supabaseAdminRequest(path, {method:"PATCH",body:JSON.stringify({seen:true})});
  redirect("/admin/members?member="+id);
}

