"use server";

import {smsReady,sendCode,validBirth,verifyCode} from "./phone";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { admin, digest } from "../lib/tat";
import { encodePassword, passwordMatches } from "../lib/room-login";
import { supabaseAdminRequest } from "../lib/supabase";

const base = "/rest/v1/aude_members";
export async function requestCode(phone:string) {
  return sendCode(phone);
}


export async function currentMember() {
  const preview=await admin();
  if (!preview && !smsReady) return null;
  const cookie=preview?"aude_member_preview":"aude_verified_member";
  const token = (await cookies()).get(cookie)?.value;
  if (!token) return null;
  const response = await supabaseAdminRequest(base + "?preview=is."+preview+"&select=id,name,phone,birth_date&session_hash=eq." +
    digest(token) + "&session_until=gt." + encodeURIComponent(new Date().toISOString()));
  return (await response.json())[0] ?? null;
}

export async function submitAccount(form: FormData) {
  const preview=await admin();
  if (!preview && !smsReady) redirect("/account?mode=signup");
  const cookie=preview?"aude_member_preview":"aude_verified_member";
  const action = form.get("action");
  const jar = await cookies();
  if (action === "logout") {
    const token = jar.get(cookie)?.value;
    if (token) await supabaseAdminRequest(base + "?preview=is."+preview+"&session_hash=eq." + digest(token), {
      method: "PATCH", body: JSON.stringify({session_hash:null, session_until:null}),
    });
    jar.delete(cookie);
    redirect("/account");
  }
  const phone = String(form.get("phone") ?? "").replace(/[- ]/g,"");
  const password = String(form.get("password") ?? "");
  const name = String(form.get("name") ?? "").trim();
  const birth=String(form.get("birth")??"");
  const signup = action === "signup";
  const apply=form.get("apply");
  const intent=apply==="assessment"||apply==="counseling"?"apply="+apply:"";
  const back = "/account?mode="+(signup?"signup":"login")+"&"+(intent?intent+"&":"")+"error=";
  if (signup && !validBirth(birth)) redirect(back+"birth");
  if (!/^010\d{8}$/.test(phone) || password.length < 12 || password.length > 128 ||
      (signup && (!name || name.length > 40 || !form.has("age") || password !== form.get("confirm"))))
    redirect(back + "input");

  if (signup && !preview && !await verifyCode(String(form.get("ticket")),phone,String(form.get("code"))).catch(()=>false))
    redirect(back+"code");
  const token = randomBytes(32).toString("hex");
  const session = {session_hash:digest(token), session_until:new Date(Date.now()+3600000).toISOString()};
  let failure = "";
  try {
    if (signup) {
      await supabaseAdminRequest(base, {method:"POST", body:JSON.stringify({
        name, phone, preview, birth_date:birth, verified_at:preview?null:new Date().toISOString(), age_confirmed_at:new Date().toISOString(),
        password_digest:await encodePassword(password), ...session,
      })});
    } else {
      const target = base + "?preview=is."+preview+"&phone=eq." + phone;
      const [member] = await (await supabaseAdminRequest(target + "&select=password_digest")).json();
      if (await passwordMatches(password,member?.password_digest))
        await supabaseAdminRequest(target,{method:"PATCH",body:JSON.stringify(session)});
      else failure = "login";
    }
  } catch (error) {
    failure = error instanceof Error && error.message.includes("23505") ? "duplicate" : "storage";
  }
  if (failure) redirect(back + failure);
  jar.set(cookie,token,{httpOnly:true,sameSite:"strict",secure:process.env.NODE_ENV==="production",path:"/",maxAge:3600});
  redirect(intent?"/account?"+intent:"/account");
}
