import Signup from './Signup'
import {Check} from 'lucide-react'
import {Password} from './RoomControls'
import {Suspense} from "react";
import AuthButton from "./AuthButton";
import {cookies} from "next/headers";

import {Privacy} from "../Privacy";
import MemberRoom from "./MemberRoom";
import {roomReturnView} from "./room-links";
import PhoneField from "./PhoneField";
import {smsReady,channels} from "./phone";
import { admin } from "../lib/tat";
import { currentMember, submitAccount } from "./actions";
import "./account.css";

const errors: Record<string,string> = {
  region:"거주지역을 끝까지 선택해 주세요.",
  limited:"로그인 시도가 많습니다. 10분 후 다시 시도해 주세요.",
  missing:"이 연락처로 가입한 계정이 없습니다.",
  code:"인증번호를 확인할 수 없습니다. 새 인증번호를 받아 주세요.",
  birth:"생년월일을 확인해 주세요. 만 14세부터 가입할 수 있습니다.",
  input:"연락처와 비밀번호 확인란을 다시 확인해 주세요.",
  duplicate:"이미 가입한 연락처예요. 로그인해 주세요.",
  login:"연락처와 비밀번호를 확인해 주세요.",
  storage:"회원 저장소 연결을 확인해 주세요.",
  withdraw:"탈퇴 처리에 실패했습니다. 다시 시도해 주세요.",
};

export default async function Account({searchParams}:{searchParams:Promise<{view?:string;via?:string;changed?:string;withdrawn?:string;apply?:string;mode?:string;error?:string;saved?:string}>}) {
  const preview=await admin();
  const {view,mode,error,saved,apply,changed,via,withdrawn} = await searchParams;
  const intent=apply==="assessment"||apply==="counseling"?apply:"";
  const signup = mode === "signup";
  const reset = mode === "reset";
  const legacy=!signup&&!reset&&via==="email"&&!preview;
  const needsCode=!smsReady&&(legacy||reset||(signup&&!preview))
  const returnView=roomReturnView(view);
  const suffix=(intent?"&apply="+intent:"")+(returnView?"&view="+returnView:"");
  const member = await currentMember();
  const jar=await cookies()
  const remembered=jar.get(preview?'aude_preview_id':'aude_login_id')?.value||''
  let retry=remembered,checked=!!remembered;
  if(error&&!signup&&!reset){try{const value=JSON.parse((await cookies()).get("aude_login_retry")?.value||"{}");if(value.column===via&&typeof value.contact==="string"){retry=value.contact;checked=value.remember===true}}catch{}}

  if(member&&saved==="joined")return <main className="memberPreview authCard joinDone">
   <Check size={52} aria-hidden="true"/><h1>{member.name}님, 환영합니다.</h1>
   <p>아우데 회원가입이 완료되었습니다.</p>
   <p>상담 신청과 일정 확인, 상담자와의 대화는<br/>[나의 상담실]에서 이용하실 수 있습니다.</p>
   <a href="/account">나의 상담실로 이동</a>
  </main>
  return <main className={member?"memberPreview hasDesk":"memberPreview authCard"}>
    {!member&&<div className="accountHeading"><small>AUDE</small>
    <h1>{member ? "나의 상담실" : signup ? (preview?"테스트 회원가입":"회원가입") : reset?"비밀번호 찾기":"로그인"}</h1></div>}
    {member ? <>
      <Suspense fallback={<p role="status">상담실을 열고 있어요…</p>}><MemberRoom view={view} intent={intent} member={member} error={error} saved={saved}/></Suspense>
    </> : <>
      {withdrawn==="1"&&<p role="status">회원 탈퇴가 접수되어 계정 이용이 종료되었습니다.</p>}
      {changed==="1" && !signup && !reset && <p role="status">비밀번호가 변경됐습니다. 새 비밀번호로 로그인해 주세요.</p>}
      {reset && <p>가입한 휴대전화 번호를 인증한 뒤 새 비밀번호를 입력해 주세요.</p>}

      {preview&&!signup&&!reset&&<p role="status">테스트 회원으로 로그인합니다.</p>}
      {signup ? <>{error&&<p role="alert">{errors[error]}</p>}
      <Signup {...{preview:!!preview,channels,intent,returnView,needsCode}}><Privacy scope="account"/></Signup></>:<form action={submitAccount}>
        <input type="hidden" name="apply" value={intent}/>
        <input type="hidden" name="view" value={returnView}/>
        {!reset&&<label>{legacy?"기존 로그인 이메일":"휴대전화 번호"}<input key={retry} name="identifier" type={legacy?"email":"tel"} required autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={legacy?254:13} defaultValue={retry.includes("@")===legacy?retry:""} placeholder={legacy?"name@example.com":"010-1234-5678"}/></label>}
        {legacy&&<p>처음 한 번만 휴대전화를 인증해 주세요. 다음부터는 휴대전화 번호로 로그인해요.</p>}
        {(signup||reset||legacy)&&<PhoneField reset={reset} legacy={legacy} channels={channels} initialValue={signup?"":retry} preview={preview}/>}
        <label>{reset?"새 비밀번호":"비밀번호"}<Password fresh={signup||reset}/></label>
        {(signup||reset) && <>
          <label>비밀번호 확인<Password fresh confirm/></label>
        </>}
        {!signup&&!reset&&<label className="ageCheck" style={{cursor:'pointer',fontSize:14,color:'#554f45',width:'fit-content',minHeight:32}}>
          <input type="checkbox" name="remember" value="yes" defaultChecked={checked}/>아이디 저장
        </label>}
        {error && <p role="alert">{errors[error]}</p>}
        <AuthButton disabled={needsCode} action={reset?"reset":"login"}/>
      </form>}
      <nav className="authLinks">
        {(!signup && !reset && !legacy)?<><a href={"/account?mode=signup"+suffix}>회원가입</a><a href={"/account?mode=reset"+suffix}>비밀번호 찾기</a></>:<a href={"/account?mode=login"+suffix}>로그인으로 돌아가기</a>}
      </nav>
      {needsCode&&<section className="signupNotice"><p>연락처 인증 준비 중으로 {legacy?"계정 전환":reset?"비밀번호 변경":"신규 가입"} 기능은 잠시 이용할 수 없어요.</p></section>}
    </>}
  </main>;
}
