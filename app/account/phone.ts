import {createHmac,randomUUID,randomInt} from "node:crypto";
import {supabaseAdminRequest} from "../lib/supabase";
import {sign} from "../lib/tat";

// Relay mode is opt-in; incomplete configuration fails closed, never falls back to direct delivery.
const relayEnabled=process.env.AUDE_RELAY_ENABLED?.trim()==="true";
const relayToken=process.env.AUDE_RELAY_TOKEN?.trim();
const key=relayEnabled?process.env.AUDE_RELAY_SOLAPI_API_KEY?.trim():process.env.SOLAPI_API_KEY?.trim();
const secret=relayEnabled?process.env.AUDE_RELAY_SOLAPI_API_SECRET?.trim():process.env.SOLAPI_API_SECRET?.trim();
const relayReady=!relayEnabled || /^[a-f0-9]{64}$/.test(relayToken||"");
const providerReady=Boolean(key && secret && relayReady);
const sendUrl=relayEnabled?"https://relay.audecounseling.com/v1/messages":"https://api.solapi.com/messages/v4/send-many/detail";
const sender=process.env.SOLAPI_SENDER?.replace(/[\s-]/g,"");
import { contactValue, type Channel } from "./contact";

const env=process.env;
const pfId="KA01PF261222015125790vWiYm6JMt6A";
const templateId="KA01TP221027002252645FPwAcO9SguY";
const reminderSmsReady=Boolean(providerReady && /^\d{8,12}$/.test(sender||"") && env.AUDE_SMS_ENABLED?.trim()==="true");
export const channels={kakao:providerReady,email:false,sms:false};
// Existing site entry points use this flag for the guest/registration switch.
export const smsReady=channels.kakao || channels.sms;

if(relayEnabled && !reminderSmsReady) console.warn("AUDE SMS unavailable",{
  keyPresent:!!key,secretPresent:!!secret,tokenValid:relayReady,
  senderValid:/^\d{8,12}$/.test(sender||""),enabled:env.AUDE_SMS_ENABLED?.trim()==="true"
});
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

function proof(channel:Channel,reset:boolean|"profile"|"convert",ticket:string,value:string,code:string){
  return sign(JSON.stringify([channel,reset==="convert"?"convert":reset==="profile"?"profile":reset?"reset":"signup",ticket,value,code]));
}

async function deliver(value:string,code:string){
  return submitMessage({to:value,type:"ATA",kakaoOptions:{pfId,templateId,disableSms:true,variables:{"#{인증번호}":code}}});
}

export const reminderText="[아우데] 새 메시지를 확인해 주세요. https://www.audecounseling.com/account?view=chat";
export function sendChatReminder(to:string){
  if(!reminderSmsReady || !/^010\d{8}$/.test(to)) return Promise.resolve(false);
  return submitMessage({from:sender,to,type:"SMS",text:reminderText});
}

async function submitMessage(message:object){
  const signal=AbortSignal.timeout(10000);
  if(!secret || !key || !relayReady) return false;
  const date=new Date().toISOString(), salt=randomUUID();
  const mac=createHmac("sha256",secret).update(date+salt).digest("hex");
  const response=await fetch(sendUrl,{
    method:"POST",signal,redirect:"error",cache:"no-store",
    headers:{"Content-Type":"application/json",Authorization:`HMAC-SHA256 apiKey=${key}, date=${date}, salt=${salt}, signature=${mac}`,...(relayEnabled && relayToken?{"X-Aude-Relay-Token":relayToken}:{})},
    body:JSON.stringify({messages:[message]})
  });
  if(!response.ok) return false;
  const result=await response.json();
  return Boolean(result.groupInfo?.groupId && !result.errorCode && !result.failedMessageList?.length && !result.groupInfo?.count?.registeredFailed);
}

export async function sendCode(channel:Channel,raw:string,reset:boolean|"profile"|"convert"=false) {
  const value=contactValue(channel,raw);
  if(!value || channel!=="kakao" || !channels[channel]) return "";
  const ticket=randomUUID();
  const code=String(randomInt(100000,1000000));
  const signature=proof(channel,reset,ticket,value,code);
  const recipient=sign("sms:"+value);
  if (!await rpc("reserve_signup_code",{ticket,recipient,signature})) return "";
  return await deliver(value,code)?ticket:"";
}

export async function verifyCode(channel:Channel,ticket:string,value:string,code:string,reset:boolean|"profile"|"convert"=false) {
  return Boolean(contactValue(channel,value)) && channels[channel] &&
    /^[0-9a-f-]{36}$/.test(ticket) && /^\d{6}$/.test(code) &&
    rpc("check_signup_code",{ticket,signature:proof(channel,reset,ticket,value,code)});
}

// Exchange a consumed OTP for a single-use form grant. Never send a second message.
function grantSignature(channel:Channel,purpose:boolean|"convert",ticket:string,value:string){
  return sign(JSON.stringify(["verified-phone-v1",channel,purpose,ticket,value]));
}
export async function exchangeCode(channel:Channel,raw:string,ticket:string,code:string,purpose:boolean|"convert"){
  const value=contactValue(channel,raw);
  if(!value||typeof ticket!=="string"||typeof code!=="string"||!await verifyCode(channel,ticket,value,code,purpose))return "";
  const grant=randomUUID();
  const signature=grantSignature(channel,purpose,grant,value);
  return await rpc("reserve_signup_code",{ticket:grant,recipient:sign("grant:"+ticket),signature})?grant:"";
}
export async function consumeGrant(channel:Channel,value:string,grant:string,purpose:boolean|"convert"){
  return !!channels[channel] && /^[a-f0-9-]{36}$/.test(grant) &&
    rpc("check_signup_code",{ticket:grant,signature:grantSignature(channel,purpose,grant,value)});
}
