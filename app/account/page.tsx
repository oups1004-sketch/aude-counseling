import Signup from './Signup'
import {Password} from './RoomControls'
import {Suspense} from "react";
import AuthButton from "./AuthButton";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";

import {Privacy} from "../Privacy";
import MemberRoom from "./MemberRoom";
import {roomIntent,roomReturnView,roomReturnDocument,roomReturnQuery} from "./room-links";
import PhoneField from "./PhoneField";
import {smsReady,channels,signupChannels} from "./phone";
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

export default async function Account({searchParams}:{searchParams:Promise<{view?:string;via?:string;changed?:string;withdrawn?:string;apply?:string;mode?:string;error?:string;saved?:string;return?:string}>}) {
  const preview=await admin();
  const {view,mode,error,saved,apply,changed,via,withdrawn,return:requestedDocument} = await searchParams;
  const intent=roomIntent(apply);
  const signup = mode === "signup";
  const reset = mode === "reset";
  const legacy=!signup&&!reset&&via==="email"&&!preview;
  const needsCode=!smsReady&&(legacy||reset||(signup&&!preview))
  const returnView=roomReturnView(view,intent);
  const returnDocument=roomReturnDocument(requestedDocument);
  const query=roomReturnQuery(returnView,intent,returnDocument);
  const suffix=query?"&"+query:"";
  const member = await currentMember();
  const jar=await cookies()
  const remembered=jar.get(preview?'aude_preview_id':'aude_login_id')?.value||''
  let retry=remembered,checked=!!remembered,keepChecked=false;
  if(error&&!signup&&!reset){try{const value=JSON.parse((await cookies()).get("aude_login_retry")?.value||"{}");if(value.column===via&&typeof value.contact==="string"){retry=value.contact;checked=value.remember===true;keepChecked=!preview&&value.keep===true}}catch{}}

  if(member&&returnDocument)redirect(returnDocument);

  if(member&&saved==="joined")return <main className="memberPreview authCard joinDone">
   <div className="joinWordmark" lang="en">AUDE<span>Psychological Counseling</span></div>
   <h1>{member.name}님, 환영합니다.</h1>
   <p>아우데 회원가입이 완료되었습니다.</p>

   <a href="/account">나의 상담실로 이동</a>
   <a className="channelLink" href="https://pf.kakao.com/_leZDX" target="_blank" rel="noopener noreferrer">카카오톡 채널 보기</a>
  </main>
  return <main className={member?"memberPreview hasDesk":"memberPreview authCard"}>
    {!member&&<div className="accountHeading"><small>AUDE</small>
    <h1>{member ? "나의 상담실" : signup ? (preview?"테스트 회원가입":"회원가입") : reset?"비밀번호 찾기":"로그인"}</h1></div>}
    {member ? <>
      <Suspense fallback={<p role="status">상담실을 열고 있어요…</p>}><MemberRoom view={returnView} intent={intent} member={member} error={error} saved={saved}/></Suspense>
    </> : <>
      {withdrawn==="1"&&<p role="status">회원 탈퇴가 접수되어 계정 이용이 종료되었습니다.</p>}
      {changed==="1" && !signup && !reset && <p role="status">비밀번호가 변경됐습니다. 새 비밀번호로 로그인해 주세요.</p>}
      {reset && <p>가입한 휴대전화 번호를 인증한 뒤 새 비밀번호를 입력해 주세요.</p>}

      {preview&&!signup&&!reset&&<p role="status">테스트 회원으로 로그인합니다.</p>}
      {signup ? <>{error&&<p role="alert">{errors[error]}</p>}
      <Signup {...{preview:!!preview,channels:signupChannels,intent,returnView,returnDocument,needsCode}}><Privacy scope="account"/></Signup></>:<form action={submitAccount}>
        <input type="hidden" name="apply" value={intent}/>
        <input type="hidden" name="view" value={returnView}/>
        <input type="hidden" name="return" value={returnDocument}/>
        {!reset&&<label>{legacy?"기존 로그인 이메일":"휴대전화 번호"}<input key={retry} name="identifier" type={legacy?"email":"tel"} required autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={legacy?254:13} defaultValue={retry.includes("@")===legacy?retry:""} placeholder={legacy?"name@example.com":"010-1234-5678"}/></label>}
        {legacy&&<p>처음 한 번만 휴대전화를 인증해 주세요. 다음부터는 휴대전화 번호로 로그인해요.</p>}
        {(signup||reset||legacy)&&<PhoneField reset={reset} legacy={legacy} channels={channels} initialValue={signup?"":retry} preview={preview}/>}
        <label>{reset?"새 비밀번호":"비밀번호"}<Password fresh={signup||reset}/></label>
        {(signup||reset) && <>
          <label>비밀번호 확인<Password fresh confirm/></label>
        </>}
        {!signup&&!reset&&<div className="loginOptions">
          <label className="ageCheck"><input type="checkbox" name="remember" value="yes" defaultChecked={checked}/>{legacy?"이메일 저장":"번호 저장"}</label>
          {!preview&&<><label className="ageCheck"><input type="checkbox" name="keepSession" value="yes" defaultChecked={keepChecked} aria-describedby="keepSessionHint"/>로그인 유지</label>
          <small id="keepSessionHint">로그인 유지는 개인 기기에서만 선택해 주세요. (최대 30일)</small></>}
        </div>}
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
