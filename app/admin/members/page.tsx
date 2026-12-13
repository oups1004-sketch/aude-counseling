import Desk from "../../account/Desk";
import { redirect } from "next/navigation";
import { admin } from "../../lib/tat";
import { supabaseAdminRequest } from "../../lib/supabase";

type Member = {gender?:string;case_no:string; id:string; name:string; phone:string; created_at:string; preview:boolean};
export default async function Members({searchParams}:{searchParams:Promise<{q?:string;member?:string;error?:string;saved?:string}>}) {
  const query=await searchParams;
  if (!(await admin())) redirect("/admin");
  const unread = new Map<string,number>();
  let members:Member[] | null = null;
  try {
    const filter=query.member && /^[a-f0-9-]{36}$/.test(query.member)?"&id=eq."+query.member:query.q?"&case_no=eq."+encodeURIComponent(query.q.trim().toUpperCase()):"";
    const response = await supabaseAdminRequest("/rest/v1/aude_members?select=id,name,phone,created_at,preview,case_no,gender&order=created_at.desc&limit=100"+filter);
    const alerts = await supabaseAdminRequest("/rest/v1/member_preview_items?select=client_id&sender=eq.client&seen=is.false&order=sent_at.desc");
    for (const row of await alerts.json()) {
      unread.set(row.client_id, (unread.get(row.client_id) ?? 0) + 1);
    }
    const list:Member[] = await response.json();
    members = list.sort((a,b)=>Number(unread.has(b.id))-Number(unread.has(a.id)));
  } catch {
    // Keep the preview link accessible before the migration is installed.
  }
  const selected = members?.find(m=>m.id===query.member);
  if (selected) return <main className="adminDashboard memberPreview hasDesk">
    <a href="/admin/members">← 회원 목록</a><h1>{selected.case_no} · 상담실</h1>{selected.gender && <p>성별 · {selected.gender}</p>}
    <Desk member={selected} office error={query.error} saved={query.saved}/>
  </main>;
  return <main className="adminDashboard memberDirectory">
    <h1>회원 관리</h1>
    <nav><a href="/account?mode=signup">회원가입 미리보기</a><a href="/account">내 상담실 ↗</a></nav>
    <form><input name="q" aria-label="사례번호" placeholder="사례번호 26-12-01" defaultValue={query.q}/><button>검색</button> <a href="/admin/members">전체</a></form>
    {!members ? <p>회원 목록을 불러오지 못했습니다.</p> : <>
      <h2>최근 가입 {members.length}명 · 새 소식이 있는 회원 우선</h2>
      {members.map(member => <article key={member.id}>
        <div><strong>{member.case_no} · {member.name}</strong>
          <small>010-****-{member.phone.slice(-4)} · {new Date(member.created_at).toLocaleDateString("ko-KR",{timeZone:"Asia/Seoul"})} 가입</small>
        </div>
        {unread.has(member.id) && <b>새 소식 {unread.get(member.id)}</b>}
        {<a href={"/admin/members?member="+member.id}>상담실 열기 →</a>}
      </article>)}
    </>}
  </main>;
}
