"use client";
import {useState} from "react";
import {requestCode} from "./actions";
import {formatPhoneInput} from "./phone-format";
import {contactValue,type Channel} from "./contact";

type Props={channels:Record<Channel,boolean>;reset:boolean;login:boolean;preview:boolean;emailFirst:boolean;initialValue?:string};
export default function PhoneField({channels,reset,login,preview,emailFirst,initialValue=""}:Props) {
  const phone:Channel=channels.sms&&!channels.kakao?"sms":"kakao";
  const [channel,setChannel]=useState<Channel>((emailFirst || (!channels[phone] && channels.email))?"email":phone);
  const [number,setNumber]=useState(!emailFirst?initialValue.replace(/^(010)(\d{4})(\d{4})$/,"$1-$2-$3"):"");
  const [address,setAddress]=useState(emailFirst?initialValue:"");
  const [ticket,setTicket]=useState("");
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState("");
  const email=channel==="email";
  const value=email?address:number;
  const verify=!login && (!preview || reset);
  const enabled=channels[channel];
  const label=email?(reset||login?"이메일":"이메일 (필수)"):"휴대전화 번호";
  const options:Channel[]=[phone,"email"];
  function clear(){setTicket("");setNote("");}
  async function send(){
    setBusy(true);
    const id=await requestCode(channel,value,reset).catch(()=>"");
    setBusy(false);
    if(id) setTicket(id);
    setNote(id?"발송을 요청했어요. 3분 안에 인증번호를 입력해 주세요.":"발송하지 못했어요. 연락처를 확인하고 1분 뒤 다시 시도해 주세요.");
  }
  return <>
    <fieldset disabled={busy} className="authChannels">
      <legend>{login?"로그인 방식":"인증 방법"}</legend>
      <div className="genderFields">{options.map(option=>
        <label key={option}>
          <input type="radio" name="channel" value={option} checked={channel===option}
            disabled={verify&&!channels[option] && (channels.email||channels[phone])}
            onChange={()=>{setChannel(option);clear();}}/>
          <span>{option==="email"?"이메일":login?"휴대전화":option==="sms"?"문자":"카카오 알림톡"}
          {verify&&!channels[option]?" · 준비 중":""}</span>
        </label>
      )}</div>
    </fieldset>
    {email&&!login&&!reset&&<div className="phoneBlock">
      <label htmlFor="contactPhone">휴대전화 번호 (필수)</label>
      <input id="contactPhone" name="phone" type="tel" autoComplete="tel-national" required
        pattern="010-?[0-9]{4}-?[0-9]{4}" placeholder="010-1234-5678" maxLength={13}
        value={number} onChange={e=>{formatPhoneInput(e.currentTarget);setNumber(e.currentTarget.value);}}/>
      <small>상담 연락을 위해 필요해요. 로그인과 비밀번호 찾기에는 인증한 이메일을 사용해요.</small>
    </div>}
    <div className="phoneBlock">
      <label htmlFor="authContact">{label}</label>
      <div className="phoneRow">
        <input key={channel} id="authContact" name={email?"email":"phone"} type={email?"email":"tel"}
          autoComplete={login?"username":email?"email":"tel-national"} required maxLength={email?254:13}
          value={value} readOnly={busy} placeholder={email?"name@example.com":"010-1234-5678"}
          pattern={email?undefined:"010-?[0-9]{4}-?[0-9]{4}"}
          onKeyDown={e=>{
            if(email)return;
            const el=e.currentTarget,i=el.selectionStart??0;
            if(i!==el.selectionEnd)return;
            if(e.key==="Backspace"&&el.value[i-1]==="-")el.setSelectionRange(i-1,i-1);
            if(e.key==="Delete"&&el.value[i]==="-")el.setSelectionRange(i+1,i+1);
          }}
          onChange={e=>{
            if(!email) formatPhoneInput(e.currentTarget);
            if(email)setAddress(e.currentTarget.value);else setNumber(e.currentTarget.value);clear();
          }}/>
        {verify&&<button type="button" onClick={send} disabled={!enabled||busy||!contactValue(channel,value)}>
          {busy?"발송 중…":ticket?"다시 받기":"인증번호 받기"}</button>}
      </div>
      {verify&&enabled&&<small>{email?"메일이 오지 않으면 스팸함도 확인해 주세요.":channel==="kakao"?"카카오톡에 등록된 번호로 알림톡을 보내요.":"문자로 인증번호를 보내요."}</small>}
      {verify&&!enabled&&<small>인증 서비스 준비 중입니다.</small>}
      {!verify&&!login&&preview&&<small>관리자 미리보기에서는 인증을 생략합니다.</small>}
      {note&&<p role="status">{note}</p>}
    </div>
    {!login&&!reset&&<>
     {!email&&<label>이메일 (필수)<input name="email" type="email" required maxLength={254} autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="name@example.com" value={address} onChange={e=>setAddress(e.target.value)} aria-describedby="deliveryHint"/></label>}
     <small id="deliveryHint">심리검사 결과지와 상담 관련 자료가 발송될 수 있어요. 본인만 사용하는 이메일 주소를 정확히 입력해 주세요.</small>
    </>}
    {verify&&<>
      <input type="hidden" name="ticket" value={ticket}/>
      <label>인증번호<input key={ticket+channel} name="code" disabled={!ticket||busy} required inputMode="numeric"
        pattern="[0-9]{6}" autoComplete="one-time-code" maxLength={6} placeholder="숫자 6자리"/></label>
    </>}
  </>;
}
