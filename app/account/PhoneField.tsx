"use client";
import {useState} from "react";
import {requestCode} from "./actions";
import {formatPhoneInput,phoneDigits} from "./phone-format";

export default function PhoneField({enabled,reset=false,login=false}:{enabled:boolean;reset?:boolean;login?:boolean}) {
  const [phone,setPhone]=useState("");
  const [ticket,setTicket]=useState("");
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState("");
  async function send(){
    setBusy(true);
    const id=await requestCode(phone,reset).catch(()=>"");
    setBusy(false);
    if(id) setTicket(id);
    setNote(id?"3분 안에 인증번호를 입력해 주세요.":"발송하지 못했습니다. 번호를 확인하고 1분 뒤 다시 시도해 주세요.");
  }
  const field=<input id="authPhone" name="phone" type="tel" inputMode="tel" autoComplete={login?"username":"tel-national"} readOnly={busy}
    onKeyDown={e=>{
      const el=e.currentTarget;
      const i=el.selectionStart??0;
      if(i!==el.selectionEnd)return;
      if(e.key==="Backspace"&&el.value[i-1]==="-")el.setSelectionRange(i-1,i-1);
      if(e.key==="Delete"&&el.value[i]==="-")el.setSelectionRange(i+1,i+1);
    }}
    onChange={e=>{
      formatPhoneInput(e.currentTarget);
      const next=phoneDigits(e.currentTarget.value);
      if(phone!==next){setPhone(next);setTicket("");setNote("");}
    }} placeholder="010-1234-5678" required pattern="010-?[0-9]{4}-?[0-9]{4}"/>;
  if(login)return <label>휴대전화 번호{field}</label>;
  return <>
    <div className="phoneBlock"><label htmlFor="authPhone">휴대전화 번호</label>
    <div className="phoneRow">{field}
    <button type="button" onClick={send} disabled={!enabled||busy||!/^010\d{8}$/.test(phone)}>{busy?"발송 중…":ticket?"다시 받기":"인증번호 받기"}</button></div>
    <input type="hidden" name="ticket" value={ticket}/>
    {note && <p role="status">{note}</p>}
    {!enabled && <small>문자 인증 준비 중</small>}</div>
    <label>인증번호<input key={ticket} name="code" disabled={!ticket} required inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code" maxLength={6} placeholder="숫자 6자리"/></label>
  </>;
}
