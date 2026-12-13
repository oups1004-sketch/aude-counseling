import {createHmac,randomUUID,randomInt} from "node:crypto";
import {supabaseAdminRequest} from "../lib/supabase";
import {sign} from "../lib/tat";

const key=process.env.SOLAPI_API_KEY;
const secret=process.env.SOLAPI_API_SECRET;
const sender=process.env.SOLAPI_SENDER?.replace(/-/g,"");
export const smsReady=Boolean(key && secret && sender && process.env.AUDE_SMS_ENABLED==="true");

export function validBirth(date:string) {
  const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
  const cutoff=String(Number(today.slice(0,4))-14)+today.slice(4);
  return /^\d{4}-\d\d-\d\d$/.test(date) && date>="1900-01-01" && date<=cutoff &&
    Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10)===date;
}

async function rpc(name:string,body:object) {
  const response=await supabaseAdminRequest("/rest/v1/rpc/"+name,{method:"POST",body:JSON.stringify(body)});
  return (await response.json())===true;
}

export async function sendCode(phone:string,reset=false) {
  if (!smsReady || !key || !secret || !/^010\d{8}$/.test(phone)) return "";
  const ticket=randomUUID();
  const code=String(randomInt(100000,1000000));
  const signature=sign([reset?"reset":"signup",ticket,phone,code].join(":"));
  if (!await rpc("reserve_signup_code",{ticket,recipient:sign("sms:"+phone),signature})) return "";
  const date=new Date().toISOString();
  const salt=randomUUID();
  const mac=createHmac("sha256",secret).update(date+salt).digest("hex");
  const response=await fetch("https://api.solapi.com/messages/v4/send",{
    method:"POST",signal:AbortSignal.timeout(10000),
    headers:{"Content-Type":"application/json",Authorization:`HMAC-SHA256 apiKey=${key}, date=${date}, salt=${salt}, signature=${mac}`},
    body:JSON.stringify({message:{from:sender,to:phone,type:"SMS",text:"[아우데] "+(reset?"비밀번호 변경":"회원가입")+" 인증번호 "+code+" (3분 이내 입력)"}})
  });
  return response.ok ? ticket : "";
}

export async function verifyCode(ticket:string,phone:string,code:string,reset=false) {
  return smsReady && /^[0-9a-f-]{36}$/.test(ticket) && /^\d{6}$/.test(code) &&
    rpc("check_signup_code",{ticket,signature:sign([reset?"reset":"signup",ticket,phone,code].join(":"))});
}
