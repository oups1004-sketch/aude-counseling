import Desk from "./Desk";
import PhoneField from "./PhoneField";
import {smsReady} from "./phone";
import { admin } from "../lib/tat";
import { currentMember, submitAccount } from "./actions";
import "./account.css";

const errors: Record<string,string> = {
  code:"인증번호를 확인할 수 없습니다. 새 번호를 받아 주세요.",
  birth:"생년월일을 확인해 주세요. 만 14세부터 가입할 수 있습니다.",
  input:"휴대전화 번호와 비밀번호 확인란을 다시 확인해 주세요.",
  duplicate:"이미 가입한 번호예요. 로그인해 주세요.",
  login:"전화번호와 비밀번호를 확인해 주세요.",
  storage:"회원 저장소 연결을 확인해 주세요.",
};

export default async function Account({searchParams}:{searchParams:Promise<{mode?:string;error?:string;saved?:string}>}) {
  const preview=await admin();
  const {mode,error,saved} = await searchParams;
  const signup = mode !== "login";
  const member = await currentMember();
  return <main className={member?"memberPreview hasDesk":"memberPreview"}>
    <small>AUDE {preview && "· 관리자 미리보기"}</small>
    <h1>{member ? "내 상담실" : signup ? "회원가입" : "로그인"}</h1>
    {member ? <>
      <Desk member={member} error={error} saved={saved}/>
      <form action={submitAccount}><button name="action" value="logout">로그아웃</button></form>
    </> : <>
      {preview && <p>가상 번호와 테스트용 비밀번호를 사용하세요.</p>}
      {!preview && !smsReady && <section className="signupNotice"><p>문자 인증 준비 중입니다. 지금은 비회원으로 신청하실 수 있습니다.</p><a href="/?guest=1#counseling">비회원 신청하기 →</a></section>}
      <p>개인상담 60분 · 80,000원</p><p>대학생·대학원생 재학증명서 제출 시 70,000원</p><p>3회기 이상 진행 시 심리검사비가 무료입니다.</p>
      <form action={submitAccount}>
        {signup && <label>이름<input name="name" required maxLength={40}/></label>}
        {signup && <label>생년월일<input name="birth" type="date" autoComplete="bday" required min="1900-01-01"/></label>}
        {signup && !preview ? <PhoneField enabled={smsReady}/> : <label>휴대전화 번호<input name="phone" type="tel" autoComplete="username" required pattern="010[ \-]?[0-9]{4}[ \-]?[0-9]{4}" placeholder="010-0000-0000"/></label>}
        <label>비밀번호<input name="password" type="password" required minLength={12} maxLength={128} autoComplete={signup?"new-password":"current-password"} placeholder="12자 이상"/></label>
        {signup && <>
          <label>비밀번호 확인<input name="confirm" type="password" required minLength={12} maxLength={128} autoComplete="new-password"/></label>
          <label><input name="age" type="checkbox" required/> 만 14세 이상입니다.</label>
        </>}
        {error && <p role="alert">{errors[error]}</p>}
        <button disabled={!preview && !smsReady} name="action" value={signup?"signup":"login"}>{signup?"가입하기":"로그인"}</button>
      </form>
      {(preview||smsReady) && <a href={signup?"/account?mode=login":"/account?mode=signup"}>{signup?"로그인":"회원가입"}</a>}
    </>}
    {preview && <a href="/admin/members">관리자 · 회원 명단 ↗</a>}
  </main>;
}
