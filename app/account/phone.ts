import {createHmac,randomUUID,randomInt} from "node:crypto";
import {supabaseAdminRequest} from "../lib/supabase";
import {sign} from "../lib/tat";

// Relay mode is opt-in; incomplete configuration fails closed, never falls back to direct delivery.
const relayEnabled=process.env.AUDE_RELAY_ENABLED==="true";
const relayToken=process.env.AUDE_RELAY_TOKEN;
const key=relayEnabled?process.env.AUDE_RELAY_SOLAPI_API_KEY:process.env.SOLAPI_API_KEY;
const secret=relayEnabled?process.env.AUDE_RELAY_SOLAPI_API_SECRET:process.env.SOLAPI_API_SECRET;
const relayReady=!relayEnabled || /^[a-f0-9]{64}$/.test(relayToken||"");
const providerReady=Boolean(key && secret && relayReady);
const sendUrl=relayEnabled?"https://relay.audecounseling.com/v1/messages":"https://api.solapi.com/messages/v4/send-many/detail";
const sender=process.env.SOLAPI_SENDER?.replace(/-/g,"");
import { contactValue, type Channel } from "./contact";

const env=process.env;
const pfId=env.SOLAPI_PF_ID;
const templateId=env.SOLAPI_AUTH_TEMPLATE_ID;
const resend=env.RESEND_API_KEY;
const from=env.AUDE_EMAIL_FROM;
export const channels={
  kakao:Boolean(providerReady && pfId && templateId && env.AUDE_KAKAO_ENABLED==="true"),
  email:Boolean(resend && contactValue("email",from) && env.AUDE_EMAIL_ENABLED==="true"),
  sms:Boolean(providerReady && sender && env.AUDE_SMS_ENABLED==="true")
};
// Existing site entry points use this flag for the guest/registration switch.
export const smsReady=channels.kakao || channels.email || channels.sms;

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

function proof(channel:Channel,reset:boolean|"profile",ticket:string,value:string,code:string){
  return sign(JSON.stringify([channel,reset==="profile"?"profile":reset?"reset":"signup",ticket,value,code]));
}

async function deliver(channel:Channel,value:string,code:string,reset:boolean|"profile",ticket:string){
  const purpose=reset==="profile"?"번호 변경":reset?"비밀번호 재설정":"회원가입";
  const signal=AbortSignal.timeout(10000);
  if(channel==="email"){
    const response=await fetch("https://api.resend.com/emails",{
      method:"POST",signal,
      headers:{"Content-Type":"application/json",Authorization:"Bearer "+resend,"Idempotency-Key":ticket},
      body:JSON.stringify({from:"아우데 <"+from+">",to:[value],subject:"[아우데] "+purpose+" 인증 안내",
        text:"아우데 "+purpose+" 인증번호는 "+code+"입니다.\n3분 안에 입력해 주세요.\n본인이 요청하지 않았다면 이 메일을 무시해 주세요."})
    });
    return response.ok && Boolean((await response.json()).id);
  }
  if(!secret || !key || !relayReady) return false;
  const date=new Date().toISOString(), salt=randomUUID();
  const mac=createHmac("sha256",secret).update(date+salt).digest("hex");
  const message=channel==="kakao"
    ? {to:value,type:"ATA",kakaoOptions:{pfId,templateId,disableSms:true,variables:{"#{인증번호}":code}}}
    : {from:sender,to:value,type:"SMS",text:"[아우데] "+purpose+" 인증번호 "+code+" (3분 이내 입력)"};
  const response=await fetch(sendUrl,{
    method:"POST",signal,redirect:"error",cache:"no-store",
    headers:{"Content-Type":"application/json",Authorization:`HMAC-SHA256 apiKey=${key}, date=${date}, salt=${salt}, signature=${mac}`,...(relayEnabled && relayToken?{"X-Aude-Relay-Token":relayToken}:{})},
    body:JSON.stringify({messages:[message]})
  });
  if(!response.ok) return false;
  const result=await response.json();
  return Boolean(result.groupInfo?.groupId && !result.errorCode && !result.failedMessageList?.length && !result.groupInfo?.count?.registeredFailed);
}

export async function sendCode(channel:Channel,raw:string,reset:boolean|"profile"=false) {
  const value=contactValue(channel,raw);
  if(!value || !channels[channel]) return "";
  const ticket=randomUUID();
  const code=String(randomInt(100000,1000000));
  const signature=proof(channel,reset,ticket,value,code);
  const recipient=sign((channel==="email"?"email:":"sms:")+value);
  if (!await rpc("reserve_signup_code",{ticket,recipient,signature})) return "";
  return await deliver(channel,value,code,reset,ticket)?ticket:"";
}

export async function verifyCode(channel:Channel,ticket:string,value:string,code:string,reset:boolean|"profile"=false) {
  return Boolean(contactValue(channel,value)) && channels[channel] &&
    /^[0-9a-f-]{36}$/.test(ticket) && /^\d{6}$/.test(code) &&
    rpc("check_signup_code",{ticket,signature:proof(channel,reset,ticket,value,code)});
}
