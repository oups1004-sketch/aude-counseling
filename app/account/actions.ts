"use server";

import {cache} from "react";
import {regionValue} from "./regions";
import {roomIntent,roomReturnDocument,roomReturnQuery} from "./room-links";
import {memberSessionPolicy} from "./session-policy";
import {contactValue,type Channel} from "./contact";
import {channels,smsReady,sendCode,exchangeCode,consumeGrant,validBirth,verifyCode} from "./phone";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes,randomUUID } from "node:crypto";
import { admin, digest, sign } from "../lib/tat";
import { encodePassword, passwordMatches } from "../lib/room-login";
import { supabaseAdminRequest } from "../lib/supabase";

const base = "/rest/v1/aude_members";
function isConfiguredTestPhone(phone:string){
  return phone!=="" && phone===contactValue("kakao",process.env.AUDE_TEST_PHONE)
    && Boolean(contactValue("email",process.env.AUDE_TEST_EMAIL)) && (process.env.AUDE_DIRECTOR_RESET_KEY?.length??0)>=16;
}
export async function requestCode(channel:Channel,value:string,reset=false,legacy=false) {
  return sendCode(channel,value,legacy===true?"convert":reset===true).catch(()=>"");
}


export async function confirmPhone(channel:Channel,value:string,ticket:string,code:string,reset=false,legacy=false){
  const grant=await exchangeCode(channel,value,ticket,code,legacy===true?"convert":reset===true).catch(()=>"");
  if(grant && legacy!==true && reset!==true){
    const phone=contactValue(channel,value);
    // Only the configured test number may coexist with its Office preview account.
    const isTestPhone=isConfiguredTestPhone(phone);
    const found=await supabaseAdminRequest(base+"?select=id&email=is.null&withdrawn_at=is.null&phone=eq."+encodeURIComponent(phone)+(isTestPhone?"&preview=is.false":"")+"&limit=1");
    if((await found.json()).length)return "duplicate";
  }
  return grant;
}

// Only explicitly enabled test members can sign in outside Office.
function sessionFilter(office:boolean){
  return office?'preview=is.true':'or=(preview.is.false,and(preview.is.true,direct_test_login.is.true))'
}
export async function currentMember() {return lookupMember()}
const lookupMember=cache(async function lookupMember(){
  const preview=await admin();
  const cookie=preview?"aude_member_preview":"aude_verified_member";
  const token = (await cookies()).get(cookie)?.value;
  if (!token) return null;
  const response = await supabaseAdminRequest(base + "?"+sessionFilter(preview)+"&withdrawn_at=is.null&select=id,name,phone,email,delivery_email,phone_verified_at,birth_date,gender,region,linked_case&session_hash=eq." +
    digest(token) + "&session_until=gt." + encodeURIComponent(new Date().toISOString()));
  return (await response.json())[0] ?? null;
})

export async function unlockProfile(password:string){
 const member=await currentMember()
 if(!member||typeof password!=='string'||!password||password.length>128)return ''
 const token=(await cookies()).get(await admin()?'aude_member_preview':'aude_verified_member')?.value
 if(!token)return ''
 const ok=await supabaseAdminRequest('/rest/v1/rpc/aude_signin_attempt',{method:'POST',body:JSON.stringify({tag:digest('profile:'+member.id)})}).then(r=>r.json())
 if(ok!==true)return 'limited'
 const [row]=await (await supabaseAdminRequest(base+'?id=eq.'+member.id+'&select=password_digest')).json()
 if(!row||!await passwordMatches(password,row.password_digest))return ''
 const expiry=Date.now()+600000
 return expiry+'.'+sign(['profile',member.id,token,row.password_digest,expiry].join(':'))
}

export async function requestProfileCode(value:string){
 if(!await currentMember())return ''
 return sendCode(channels.sms?'sms':'kakao',value,'profile').catch(()=>'')
}

export async function submitAccount(form: FormData) {
  const preview=await admin();
  const cookie=preview?"aude_member_preview":"aude_verified_member";
  const action = form.get("action");
  const apply=roomIntent(form.get("apply"));
  const returnDocument=roomReturnDocument(form.get("return"));
  const destination=roomReturnQuery(form.get("view"),apply,returnDocument);
  if (!smsReady && (action==="reset" || (action==="signup" && !preview)))
    redirect((action==="reset"?"/account?mode=reset":"/account?mode=signup")+(destination?"&"+destination:""));
  const jar = await cookies();
  if (action === "logout") {
    const token = jar.get(cookie)?.value;
    if (token) await supabaseAdminRequest(base + "?"+sessionFilter(preview)+"&session_hash=eq." + digest(token), {
      method: "PATCH", body: JSON.stringify({session_hash:null, session_until:null}),
    });
    jar.delete(cookie);
    redirect("/account");
  }
  if(action==="profile"){
    const m=await currentMember(),token=jar.get(cookie)?.value
    if(!m||!token)redirect('/account')
    const back='/account?view=profile&error='
    const target=base+'?id=eq.'+m.id+'&withdrawn_at=is.null&session_hash=eq.'+digest(token)+'&session_until=gt.'+encodeURIComponent(new Date().toISOString())
    const [expiry,proof]=String(form.get('proof')||'').split('.')
    const [account]=await(await supabaseAdminRequest(target+'&select=password_digest')).json()
    if(!account||!(Number(expiry)>Date.now())||proof!==sign(['profile',m.id,token,account.password_digest,expiry].join(':')))redirect(back+'password')
    const name=String(form.get('name')||'').trim(),gender=String(form.get('gender')),birth_date=String(form.get('birth'))
    const delivery_email=contactValue('email',form.get('email'))
    if(!delivery_email||!name||name.length>40||!validBirth(birth_date)||!['남성','여성','기타'].includes(gender))redirect(back+'input')
    const update:Record<string,string|null>={name,gender,birth_date,delivery_email}
    update.region=regionValue(form)
    if(!update.region)redirect(back+'region')
    const channel=channels.sms?'sms':'kakao'
    const phone=contactValue(channel,form.get('phone'))
    if(phone!==contactValue(channel,m.phone)||String(form.get('phone')||'')!==(m.phone||'')&&!phone){
      if(!phone||!await verifyCode(channel,String(form.get('ticket')),phone,String(form.get('code')),'profile').catch(()=>false))redirect(back+'code')
      update.phone=phone;update.phone_verified_at=new Date().toISOString()
    }
    const result=await supabaseAdminRequest(target+'&select=id',{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(update)}).catch(()=>null)
    if(!result||!(await result.json()).length)redirect(back+'input')
    redirect('/account?view=profile&saved='+randomUUID())
  }
  const rememberKey=preview?"aude_preview_id":"aude_login_id"
  const forget=()=>jar.delete({name:rememberKey,path:"/account"})
  if(action==="withdraw"){
    const member=await currentMember();
    const token=jar.get(cookie)?.value;
    if(!member||!token||!form.has("confirmWithdrawal"))redirect("/account");
    const r=await supabaseAdminRequest(base+"?id=eq."+member.id+"&session_hash=eq."+digest(token)+"&withdrawn_at=is.null&select=id",{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({withdrawn_at:new Date().toISOString(),delivery_email:null,session_hash:null,session_until:null,password_digest:await encodePassword(randomBytes(32).toString("hex"))})}).catch(()=>null);
    if(!r||!(await r.json()).length)redirect("/account?error=withdraw");
    forget();jar.delete(cookie);jar.delete({name:"aude_login_retry",path:"/account"});redirect("/account?withdrawn=1");
  }
  const identifier=action==="login"&&form.has("identifier")?String(form.get("identifier")).trim():null;
  const channel:Channel=identifier===null?String(form.get("channel")??"") as Channel:identifier.includes("@")?"email":"sms";
  const column=channel==="email"?"email":"phone";
  const contact=contactValue(channel,identifier??form.get(column));
  const email=contactValue("email",form.get("email"));
  const phone=contactValue("kakao",form.get("phone"));
  // A number entered for contact only must never be used for login or recovery.
  const direct=action==="login"&&!preview&&column==="phone"
  const target=direct?base+"?withdrawn_at=is.null&email=is.null&phone=eq."+encodeURIComponent(contact)
    +"&or=(and(preview.is.false,phone_verified_at.not.is.null),and(preview.is.true,direct_test_login.is.true))"
    :base+"?preview=is."+preview+"&withdrawn_at=is.null&"+column+"=eq."+encodeURIComponent(contact)
    +(column==="phone"?"&email=is.null"+(preview?"":"&phone_verified_at=not.is.null"):"");
  const password = String(form.get("password") ?? "");
  const name = String(form.get("name") ?? "").trim();
  const birth=["year","month","day"].map(key=>String(form.get(key)??"").padStart(2,"0")).join("-");
  const gender=String(form.get("gender")||"");
  const reset=action==="reset";
  const signup = action === "signup";
  const intent=apply?"apply="+apply:"";
  const back = "/account?mode="+(reset?"reset":signup?"signup":"login")+"&via="+encodeURIComponent(column)+"&"+(destination?destination+"&":"")+"error=";
  const remember=action==="login"&&form.get("remember")==="yes"
  const keep=action==="login"&&!preview&&form.get("keepSession")==="yes";
  if(action==="login"&&!remember)forget()
  if(action==="login"&&contact)jar.set("aude_login_retry",JSON.stringify({column,contact,remember,keep}),{httpOnly:true,sameSite:"strict",secure:process.env.NODE_ENV==="production",path:"/account",maxAge:300});
  if ((signup||reset)&&column!=="phone") redirect(back+"input");
  if (signup && !validBirth(birth)) redirect(back+"birth");
  if (!contact || (signup && (!phone||!email)) || (!signup && !reset && action!=="login") || password.length < 8 || password.length > 128 ||
      (reset && (!smsReady || password!==form.get("confirm"))) ||
      (signup && (!["남성","여성","기타"].includes(gender) || !name || name.length > 40 || !form.has("age") || !form.has("privacy") || password !== form.get("confirm"))))
    redirect(back + "input");

  if(signup&&!regionValue(form))redirect(back+"region");
  if ((reset || (signup && !preview)) && !await consumeGrant(channel,contact,String(form.get("grant")),reset).catch(()=>false))
    redirect(back+"code");
  if(reset){
    const body={password_digest:await encodePassword(password),session_hash:null,session_until:null};
    const result=await supabaseAdminRequest(target+"&select=id",{
      method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify(body)
    }).catch(()=>null);
    if(!result) redirect(back+"storage");
    if(!(await result.json()).length) redirect(back+"missing");
    redirect("/account?mode=login&changed=1&via="+column+(destination?"&"+destination:""));
  }
  const token = randomBytes(32).toString("hex");
  let policy=memberSessionPolicy(keep,preview);
  const session = {session_hash:digest(token), session_until:policy.until};
  let failure = "";
  try {
    if (signup) {
      await supabaseAdminRequest(base, {method:"POST", body:JSON.stringify({
        name, phone, region:regionValue(form), email:null,delivery_email:email,
        phone_verified_at:!preview && column==="phone"?new Date().toISOString():null,
        ...(!preview && isConfiguredTestPhone(phone) && email===contactValue("email",process.env.AUDE_TEST_EMAIL)?{test_signup:true}:{}),
        preview, gender, privacy_version:"aude-phone-v6", birth_date:birth, verified_at:preview?null:new Date().toISOString(), age_confirmed_at:new Date().toISOString(),
        password_digest:await encodePassword(password), ...session,
      })});
    } else {

      // Overlap independent reads. Never derive a password or issue a session before approval.
      const [allowed,accounts]=await Promise.all([
        supabaseAdminRequest("/rest/v1/rpc/aude_signin_attempt",{method:"POST",body:JSON.stringify({tag:digest("login:"+contact)})}).then(r=>r.json()),
        supabaseAdminRequest(target+"&select=id,password_digest,delivery_email,preview&order=preview.asc&limit=1").then(r=>r.json())
      ])
      if(allowed!==true)failure="limited"
      else {
      const member=accounts[0]
      if (await passwordMatches(password,member?.password_digest)){
        const migrate=column==="email"&&!preview;
        const method=form.get("channel");
        if(migrate && (!phone || (method!=="sms"&&method!=="kakao") ||
          !await consumeGrant(method,phone,String(form.get("grant")),"convert").catch(()=>false))) {
          failure="code";
        } else {
        if (member.preview===true) { policy=memberSessionPolicy(false,true); session.session_until=policy.until; }
        const changes=migrate?{...session,phone,email:null,delivery_email:member.delivery_email||contact,phone_verified_at:new Date().toISOString()}:session;
        const updated=await supabaseAdminRequest(target+"&id=eq."+member.id+"&password_digest=eq."+encodeURIComponent(member.password_digest)+"&select=id",{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify(changes)})
        if(!(await updated.json()).length)failure="login"
        }
      }
      else failure = "login";
      }
    }
  } catch (error) {
    failure = error instanceof Error && error.message.includes("23505") ? "duplicate" : "storage";
  }
  if (failure) redirect(back + failure);
  jar.delete({name:"aude_login_retry",path:"/account"});
  if(remember)jar.set(rememberKey,column==="email"&&!preview?phone:contact,{httpOnly:true,sameSite:"strict",secure:process.env.NODE_ENV==="production",path:"/account",maxAge:60*60*24*30})
  jar.set(cookie,token,policy.cookie);
  if(returnDocument)redirect(returnDocument);
  if(signup&&intent)redirect("/account?view=apply&"+intent);
  if(signup&&!destination)redirect("/account?saved=joined");
  redirect(destination?"/account?"+destination:"/account");
}
