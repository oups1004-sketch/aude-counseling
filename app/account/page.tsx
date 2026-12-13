import Desk from "./Desk";
import { notFound } from "next/navigation";
import { admin } from "../lib/tat";
import { currentMember, submitAccount } from "./actions";
import "./account.css";

const errors: Record<string,string> = {
  input:"휴대전화 번호와 비밀번호 확인란을 다시 확인해 주세요.",
  duplicate:"이미 가입한 번호예요. 로그인해 주세요.",
  login:"전화번호와 비밀번호를 확인해 주세요.",
  storage:"회원 저장소 연결을 확인해 주세요.",
};

export default async function Account({searchParams}:{searchParams:Promise<{mode?:string;error?:string;saved?:string}>}) {
  if (!(await admin())) notFound();
  const {mode,error,saved} = await searchParams;
  const signup = mode === "signup";
  const member = await currentMember();
  return <main className={member?"memberPreview hasDesk":"memberPreview"}>
    <small>AUDE · 관리자 미리보기</small>
    <h1>{member ? "내 상담실" : signup ? "회원가입" : "로그인"}</h1>
    {member ? <>
      <Desk member={member} error={error} saved={saved}/>
      <form action={submitAccount}><button name="action" value="logout">로그아웃</button></form>
    </> : <>
      <p>문자 발송 없이 저장됩니다. 가상 번호와 테스트용 비밀번호를 사용하세요.</p>
      <form action={submitAccount}>
        {signup && <label>이름<input name="name" required maxLength={40}/></label>}
        <label>휴대전화 번호<input name="phone" type="tel" autoComplete="username" required pattern="010[ \-]?[0-9]{4}[ \-]?[0-9]{4}" placeholder="010-0000-0000"/></label>
        <label>비밀번호<input name="password" type="password" required minLength={12} maxLength={128} autoComplete={signup?"new-password":"current-password"} placeholder="12자 이상"/></label>
        {signup && <>
          <label>비밀번호 확인<input name="confirm" type="password" required minLength={12} maxLength={128} autoComplete="new-password"/></label>
          <label><input name="age" type="checkbox" required/> 만 14세 이상입니다.</label>
        </>}
        {error && <p role="alert">{errors[error]}</p>}
        <button name="action" value={signup?"signup":"login"}>{signup?"가입하기":"로그인"}</button>
      </form>
      <a href={signup?"/account":"/account?mode=signup"}>{signup?"로그인":"회원가입"}</a>
    </>}
    <a href="/admin/members">회원 명단</a>
  </main>;
}
