export type Channel = "email" | "kakao" | "sms";
export function contactValue(channel:unknown, value:unknown) {
  if(typeof value!=="string" || value.length>254) return "";
  if(channel==="email"){
    const address=value.trim().toLowerCase();
    const [local,domain,...extra]=address.split("@");
    if(extra.length || !domain || local.length>64 || !/^[a-z0-9_+%-]+(?:\.[a-z0-9_+%-]+)*$/.test(local)) return "";
    return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)?address:"";
  }
  const digits=value.replace(/[- ]/g,"");
  return (channel==="kakao"||channel==="sms") && /^010\d{8}$/.test(digits)?digits:"";
}

export function maskedContact(member:{phone:string;email?:string|null;preview?:boolean}){
  return "010-****-"+member.phone.slice(-4)+(member.email?(member.preview?" · 미리보기":" · 이메일 인증"):"");
}
