"use client";
import {useEffect,useState} from "react";
import {requestCode} from "./actions";
import {formatPhoneInput} from "./phone-format";
import {contactValue,type Channel} from "./contact";

type Props={channels:Record<Channel,boolean>;reset:boolean;preview:boolean;initialValue?:string;legacy?:boolean};
export default function PhoneField({channels,reset,preview,initialValue="",legacy}:Props) {
  const [channel,setChannel]=useState<"sms"|"kakao">(channels.kakao?"kakao":"sms");
  const [number,setNumber]=useState((contactValue("sms",initialValue)||"").replace(/^(010)(\d{4})(\d{4})$/,"$1-$2-$3"));
  const [address,setAddress]=useState("");
  const [ticket,setTicket]=useState("");
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState("");
  const [remaining,count]=useState(0);
  useEffect(()=>{
    if(!remaining)return;
    const timer=setTimeout(()=>count(n=>Math.max(0,n-1)),1000);
    return ()=>clearTimeout(timer);
  },[remaining]);
  const value=number;
  const verify=!preview || reset || legacy;
  const enabled=channels[channel];
  const options=["kakao","sms"] as const;
  function clear(){setTicket("");setNote("");}
  async function send(){
    setBusy(true);
    const id=await requestCode(channel,value,reset,legacy).catch(()=>"");
    setBusy(false);
    if(id){setTicket(id);count(60);}
    setNote(id?"발송을 요청했어요. 3분 안에 인증번호를 입력해 주세요.":"발송하지 못했어요. 연락처를 확인하고 1분 뒤 다시 시도해 주세요.");
  }
  return <>
    {verify&&channels.sms&&channels.kakao?<fieldset disabled={busy} className="authChannels">
      <legend>인증 방법</legend>
      <div className="genderFields">{options.map(option=>
        <label key={option}>
          <input type="radio" name="channel" value={option} checked={channel===option}
            onChange={()=>{setChannel(option);clear();}}/>
          <span>{option==="sms"?"문자 메시지":"카카오 알림톡"}</span>
        </label>
      )}</div>
    </fieldset>:<input type="hidden" name="channel" value={channel}/>}
    <div className="phoneBlock">
      <label htmlFor="authContact">휴대전화 번호</label>
      <div className="phoneRow">
        <input id="authContact" name="phone" type="tel" autoComplete="tel-national" required maxLength={13}
          value={value} readOnly={busy} placeholder="010-1234-5678" pattern="010-?[0-9]{4}-?[0-9]{4}"
          onKeyDown={e=>{
            
            const el=e.currentTarget,i=el.selectionStart??0;
            if(i!==el.selectionEnd)return;
            if(e.key==="Backspace"&&el.value[i-1]==="-")el.setSelectionRange(i-1,i-1);
            if(e.key==="Delete"&&el.value[i]==="-")el.setSelectionRange(i+1,i+1);
          }}
          onChange={e=>{
            formatPhoneInput(e.currentTarget);
            setNumber(e.currentTarget.value);clear();
          }}/>
        {verify&&<button type="button" onClick={send} disabled={!enabled||busy||remaining>0||!contactValue(channel,value)}>
          {busy?"발송 중…":remaining?remaining+"초 후 재발송":ticket?"다시 받기":"인증번호 받기"}</button>}
      </div>
      {verify&&enabled&&<small>{channel==="kakao"?"카카오톡으로 인증번호를 보내요.":"문자로 인증번호를 보내요."}</small>}
      
      {!verify&&preview&&<small>관리자 미리보기에서는 인증을 생략합니다.</small>}
      {note&&<p role="status">{note}</p>}
    </div>
    {verify&&<>
      <input type="hidden" name="ticket" value={ticket}/>
      <label>인증번호<input key={ticket+channel} name="code" readOnly={busy} required inputMode="numeric"
        pattern="[0-9]{6}" autoComplete="one-time-code" maxLength={6} placeholder="숫자 6자리"/></label>
    </>}
    {!reset&&!legacy&&<label>이메일 (필수)
      <input name="email" type="email" required maxLength={254} autoComplete="email" autoCapitalize="none"
        spellCheck={false} placeholder="name@example.com" value={address}
        onChange={e=>{setAddress(e.target.value);e.target.setCustomValidity(contactValue("email",e.target.value)?"":"이메일 주소를 확인해 주세요.");}} aria-describedby="deliveryHint"/>
      <small id="deliveryHint">심리검사 결과지 등 상담 관련 자료가 발송될 수 있어요. 정확한 이메일 주소를 입력해 주세요.</small>
    </label>}
  </>;
}
