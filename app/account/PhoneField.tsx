"use client";
import {useEffect,useState,useRef} from "react";
import {requestCode,confirmPhone} from "./actions";
import {formatPhoneInput} from "./phone-format";
import {contactValue,type Channel} from "./contact";

type Props={onVerified?:(ok:boolean)=>void;phoneOnly?:boolean;channels:Record<Channel,boolean>;reset:boolean;preview:boolean;initialValue?:string;legacy?:boolean};
export default function PhoneField({onVerified,phoneOnly,channels,reset,preview,initialValue="",legacy}:Props) {
  const [channel,setChannel]=useState<"sms"|"kakao">(channels.kakao?"kakao":"sms");
  const [number,setNumber]=useState((contactValue("sms",initialValue)||"").replace(/^(010)(\d{4})(\d{4})$/,"$1-$2-$3"));
  const [address,setAddress]=useState("");
  const [ticket,setTicket]=useState("");
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState("");
  const [code,setCode]=useState("");
  const [grant,approve]=useState("");
  const [deadline,until]=useState(0);
  const [seconds,count]=useState(0);
  const [checking,check]=useState(false);
  const otp=useRef<HTMLInputElement>(null);
  const phone=useRef<HTMLInputElement>(null);
  const pending=busy||checking;
  useEffect(()=>{
    if(!deadline)return;
    const tick=()=>{
      const left=Math.max(0,Math.ceil((deadline-Date.now())/1000));
      count(left);
      if(!left){
        until(0);
        if(grant){onVerified?.(false);approve("");setTicket("");setNote("인증 유효시간이 지났어요. 다시 인증해 주세요.");}
      }
    };
    tick();
    const timer=setInterval(tick,500);
    return ()=>clearInterval(timer);
  },[deadline,grant]);
  useEffect(()=>{if(ticket&&!grant)otp.current?.focus()},[ticket,grant]);
  const value=number;
  const verify=!preview || reset || legacy;
  const enabled=channels[channel];
  const options=["kakao","sms"] as const;
  const wait=Math.max(0,seconds-120);
  useEffect(()=>{
    phone.current?.setCustomValidity(verify&&!grant?"휴대전화 인증을 완료해 주세요.":"");
  },[verify,grant,number]);
  function clear(){if(grant)onVerified?.(false);setTicket("");setNote("");setCode("");until(0);count(0);approve("");}
  async function send(){
    setBusy(true);setNote("");
    const start=Date.now();
    const id=await requestCode(channel,value,reset,legacy).catch(()=>"");
    setBusy(false);
    if(id){setTicket(id);setCode("");count(180);until(start+180000);}
    else setNote("발송하지 못했어요. 번호를 확인하고 1분 뒤 다시 시도해 주세요.");
  }
  async function confirm(digits=code){
    if(pending||!ticket||!seconds||digits.length!==6)return;
    check(true);setNote("");
    const start=Date.now();
    const proof=await confirmPhone(channel,value,ticket,digits,reset,legacy).catch(()=>"");
    check(false);
    if(proof==="duplicate"){
      setTicket("");setCode("");until(0);
      setNote("이미 가입된 휴대전화 번호예요. 로그인해 주세요.");
      return;
    }
    if(proof){onVerified?.(true);approve(proof);until(start+180000);setCode("");}
    else {setNote("인증번호를 확인해 주세요. 계속 실패하면 새 번호를 받아 주세요.");otp.current?.select();}
  }
  return <>
    {verify&&!grant&&channels.sms&&channels.kakao?<fieldset disabled={pending} className="authChannels">
      <legend>인증 방법</legend>
      <div className="genderFields">{options.map(option=>
        <label key={option}>
          <input type="radio" name="channel" value={option} checked={channel===option}
            onChange={()=>{setChannel(option);clear();}}/>
          <span>{option==="sms"?"문자 메시지":"카카오톡"}</span>
        </label>
      )}</div>
    </fieldset>:<input type="hidden" name="channel" value={channel}/>}
    <div className="phoneBlock" data-start={onVerified&&!ticket&&!grant?"yes":undefined}>
      <label htmlFor="authContact">휴대전화 번호</label>
      <div className="phoneRow">
        <input ref={phone} id="authContact" name="phone" type="tel" autoComplete="tel-national" required maxLength={13}
          value={value} readOnly={pending||!!grant} placeholder="010-1234-5678" pattern="010-?[0-9]{4}-?[0-9]{4}"
          onKeyDown={e=>{
            if(e.key==="Enter"&&verify&&!grant){e.preventDefault();if(!pending&&!wait&&enabled&&contactValue(channel,value))void send();return;}
            
            const el=e.currentTarget,i=el.selectionStart??0;
            if(i!==el.selectionEnd)return;
            if(e.key==="Backspace"&&el.value[i-1]==="-")el.setSelectionRange(i-1,i-1);
            if(e.key==="Delete"&&el.value[i]==="-")el.setSelectionRange(i+1,i+1);
          }}
          onChange={e=>{
            formatPhoneInput(e.currentTarget);
            setNumber(e.currentTarget.value);clear();
          }}/>
        {verify&&(grant?<><span role="status" className="otpOK">✓ 인증 완료</span>
          <button type="button" className="editNumber" onClick={()=>{clear();phone.current?.focus();phone.current?.select()}}>변경</button></>:
          <button type="button" onClick={send} disabled={!enabled||pending||wait>0||!contactValue(channel,value)}>
          {busy?"발송 중…":wait?"재발송 "+wait+"초":ticket?"다시 받기":"인증번호 받기"}</button>)}
      </div>
      {verify&&ticket&&!grant&&<div className="otpPanel">
        <label htmlFor="otpCode">인증번호</label>
        <div className="phoneRow">
          <input id="otpCode" ref={otp} type="text" inputMode="numeric" autoComplete="one-time-code"
            maxLength={6} placeholder="6자리" value={code} readOnly={pending||!seconds}
            onChange={e=>{const digits=e.target.value.replace(/[^0-9]/g,"");setCode(digits);setNote("");if(onVerified&&digits.length===6)void confirm(digits)}}
            onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();void confirm()}}}/>
          <span className="otpClock" role="timer">{String(Math.floor(seconds/60)).padStart(2,"0")}:{String(seconds%60).padStart(2,"0")}</span>
          <button type="button" disabled={pending||code.length!==6||!seconds} onClick={()=>confirm()}>{checking?"확인 중…":"인증하기"}</button>
        </div>
      </div>}
      {verify&&<input type="hidden" name="grant" value={grant}/>}
      {ticket&&!grant&&!seconds?<p role="alert">인증 시간이 만료됐어요. 다시 받기를 눌러 주세요.</p>:note&&<p role="alert">{note}</p>}
    </div>
    {verify&&!grant&&channel==="kakao"&&(!ticket||seconds>0)&&<small role="status">
      {ticket ? <><strong style={{fontWeight:600}}>카카오 알림톡</strong>으로 받은 인증번호 6자리를 입력해 주세요.</>
        : <>인증번호는 <strong style={{fontWeight:600}}>카카오 알림톡</strong>으로 발송됩니다.</>}
    </small>}
    {!phoneOnly&&!reset&&!legacy&&<label className="deliveryField">이메일
      <input name="email" type="email" required maxLength={254} autoComplete="email" autoCapitalize="none"
        spellCheck={false} placeholder="name@example.com" value={address}
        onChange={e=>{setAddress(e.target.value);e.target.setCustomValidity(contactValue("email",e.target.value)?"":"이메일 주소를 확인해 주세요.");}} aria-describedby="deliveryHint"/>
      <small id="deliveryHint">심리검사 결과지 등 상담 관련 자료가 발송될 수 있어요. 정확한 이메일 주소를 입력해 주세요.</small>
    </label>}
  </>;
}
