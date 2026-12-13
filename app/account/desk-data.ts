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
  const back = office ? "/admin/members?member="+id : "/account?desk=1";
  const get = (field:string) => String(data.get(field)??"").trim().slice(0,500);
  const kind = get("kind");
  const entry = {client_id:id, id:key, kind, sender:office?"office":"client"};
  let payload;
  if (kind==="request" && !office && get("time") && get("age") && data.has("consent")) {
    payload = {body:[get("service"),get("test")].filter(Boolean).join(" · "),details:{time:get("time"),age:get("age"),student:data.has("student"),reason:get("reason")}};
  } else if (kind==="booking" && office) {
    const start = Date.parse(get("start")+":00+09:00");
    const link = get("link");
    if (!(start>Date.now()) || !/^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(link)) redirect(back+"&error=booking");
    payload = {body:get("service"),details:{start:new Date(start).toISOString(),link,amount:get("amount")}};
  } else if (kind==="file") {
    const file = data.get("file");
    if (!(file instanceof File) || !file.size || file.size>700000 || !/\.(pdf|jpe?g|png)$/i.test(file.name)) redirect(back+"&error=file");
    payload = {body:file.name,details:{category:office?get("category"):"제출 서류"},attachment:Buffer.from(await file.arrayBuffer()).toString("base64")};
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
