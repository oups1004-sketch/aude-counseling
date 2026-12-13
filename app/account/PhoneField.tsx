"use client";
import {useState} from "react";
import {requestCode} from "./actions";

export default function PhoneField({enabled,reset=false}:{enabled:boolean;reset?:boolean}) {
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
  return <>
    <div className="phoneBlock"><label htmlFor="authPhone">휴대전화 번호</label>
    <div className="phoneRow"><input id="authPhone" name="phone" type="tel" autoComplete="tel-national" readOnly={busy} value={phone}
      onChange={e=>{setPhone(e.target.value.replace(/\D/g,"").slice(0,11));setTicket("");setNote("");}}
      placeholder="01012345678" required pattern="010[0-9]{8}"/>
    <button type="button" onClick={send} disabled={!enabled||busy||!/^010\d{8}$/.test(phone)}>{busy?"발송 중…":ticket?"다시 받기":"인증번호 받기"}</button></div>
    <input type="hidden" name="ticket" value={ticket}/>
    {note && <p role="status">{note}</p>}
    {!enabled && <small>문자 인증 준비 중</small>}</div>
    <label>인증번호<input key={ticket} name="code" disabled={!ticket} required inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code" maxLength={6} placeholder="숫자 6자리"/></label>
  </>;
}
