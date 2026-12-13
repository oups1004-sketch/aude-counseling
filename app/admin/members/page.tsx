import Desk from "../../account/Desk";
import { redirect } from "next/navigation";
import { admin } from "../../lib/tat";
import { supabaseAdminRequest } from "../../lib/supabase";

type Member = {id:string; name:string; phone:string; created_at:string; preview:boolean};
export default async function Members({searchParams}:{searchParams:Promise<{member?:string;error?:string;saved?:string}>}) {
  const query=await searchParams;
  if (!(await admin())) redirect("/admin");
  let members:Member[] | null = null;
  try {
    const response = await supabaseAdminRequest("/rest/v1/aude_members?select=id,name,phone,created_at,preview&order=created_at.desc&limit=100");
    members = await response.json();
  } catch {
    // Keep the preview link accessible before the migration is installed.
  }
  const selected = members?.find(m=>m.preview && m.id===query.member);
  if (selected) return <main className="adminDashboard memberPreview hasDesk">
    <a href="/admin/members">← 회원 목록</a><h1>상담실 미리보기</h1>
    <Desk member={selected} office error={query.error} saved={query.saved}/>
  </main>;
  return <main className="adminDashboard" style={{padding:"32px 5%"}}>
    <h1>회원 관리</h1>
    <p style={{marginBlock:20}}><a href="/account?mode=signup">회원가입 미리보기 ↗</a>　<a href="/account">로그인 미리보기 ↗</a></p>
    {!members ? <p>회원 저장소 연결을 확인해 주세요.</p> : members.length === 0 ?
      <p>아직 가입한 회원이 없습니다.</p> : <>
      <h2>최근 가입 회원 · 최대 100명</h2>
      {members.map(member => <article key={member.id} style={{display:"flex",gap:20,flexWrap:"wrap",paddingBlock:18,borderBottom:"1px solid #ddd"}}>
        <strong>{member.name}</strong>{member.preview && <a href={"/admin/members?member="+member.id}>신청 · 메시지 · 서류 ↗</a>}
        <span>010-****-{member.phone.slice(-4)}</span>
        <span>{member.preview?"미리보기 · 미인증":"인증 완료"}</span>
        <time>{new Date(member.created_at).toLocaleDateString("ko-KR",{timeZone:"Asia/Seoul"})}</time>
      </article>)}
    </>}
  </main>;
}
