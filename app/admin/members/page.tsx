import {maskedContact} from "../../account/contact";
import { ArrowUpRight, ChevronRight, Contact, Search, SearchX, RotateCw, UserRoundPlus } from "lucide-react";
import styles from "./directory.module.css";
import Desk from "../../account/Desk";
import { redirect } from "next/navigation";
import { admin } from "../../lib/tat";
import { supabaseAdminRequest } from "../../lib/supabase";

type Member = {gender?:string;case_no:string; id:string; name:string; phone:string;phone_verified_at?:string|null;email?:string|null; created_at:string; preview:boolean};
export default async function Members({searchParams}:{searchParams:Promise<{q?:string;member?:string;error?:string;saved?:string}>}) {
  const query=await searchParams;
  const term = typeof query.q === "string" ? query.q.trim().toUpperCase() : "";
  if (!(await admin())) redirect("/admin");
  const unread = new Map<string,number>();
  let members:Member[] | null = null;
  try {
    const filter=query.member && /^[a-f0-9-]{36}$/.test(query.member)?"&id=eq."+query.member:term?"&case_no=eq."+encodeURIComponent(term):"";
    const response = await supabaseAdminRequest("/rest/v1/aude_members?select=id,name,phone,email,phone_verified_at,created_at,preview,case_no,gender&order=created_at.desc&limit=100"+filter);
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
    <a href="/admin/members">← 회원 목록</a>　<a href="/admin/forms">서류 관리</a><h1 className={styles.title}>{selected.case_no} · 상담실</h1>{selected.gender && <p>성별 · {selected.gender}</p>}
    <Desk member={selected} office error={query.error} saved={query.saved}/>
  </main>;
  const EmptyIcon = !members ? RotateCw : term ? SearchX : Contact;
  return <main className={styles.directory}>
    <div className={styles.top}>
      <h1 className={styles.title}>회원 관리</h1><a href="/admin/forms">서류 관리 →</a>
      <nav aria-label="회원 화면 바로가기">
        <a href="/account?mode=signup"><UserRoundPlus size={16}/>회원가입 미리보기</a>
        <a href="/account">내 상담실 <ArrowUpRight size={16}/></a>
      </nav>
    </div>
    <section className={styles.panel} aria-label="회원 목록">
      <div className={styles.toolbar}>
        <h2>{term ? "검색 결과" : "최근 가입"}{members && <span>{members.length}명</span>}</h2>
        <form action="/admin/members" role="search">
          <label>
            <Search size={17}/>
            <input type="search" name="q" key={term} aria-label="사례번호" placeholder="사례번호 검색 (예: 26-12-01)" defaultValue={term}/>
          </label>
          <button type="submit">검색</button>
          {term && <a href="/admin/members">전체</a>}
        </form>
      </div>
      <div className={styles.labels} aria-hidden="true">
        <span>회원명</span><span>사례번호</span><span>휴대전화</span><span>가입일</span><span>상담실</span>
      </div>
      {!members?.length ? <div className={styles.empty}>
        <div><EmptyIcon size={29} strokeWidth={1.6}/></div>
        <strong>{!members ? "회원 목록을 불러오지 못했어요" : term ? "일치하는 사례번호가 없어요" : "아직 가입한 회원이 없어요"}</strong>
        {!members ? <a href={term ? "/admin/members?q="+encodeURIComponent(term) : "/admin/members"}>다시 시도</a>
          : term ? <a href="/admin/members">회원 목록 보기</a>
          : <p>첫 회원이 가입하면 여기에 표시됩니다.</p>}
      </div> : members.map(member => <a className={styles.row} key={member.id} href={"/admin/members?member="+member.id}>
        <strong><i aria-hidden="true">{member.name.slice(0,1)}</i>{member.name}</strong>
        <span>{member.case_no}</span>
        <span>{maskedContact(member)}{member.email && !member.phone_verified_at && " · 번호 미인증"}</span>
        <time dateTime={member.created_at}>{new Date(member.created_at).toLocaleDateString("sv-SE",{timeZone:"Asia/Seoul"})}</time>
        <span>{unread.has(member.id) ? <b>새 소식 {unread.get(member.id)}</b> : "상담실"} <ChevronRight size={16}/></span>
      </a>)}
    </section>
    {members && members.length > 0 && <p className={styles.note}>{!term && members.length === 100 && "최근 가입 100명 · "}새 소식이 있는 회원부터 표시합니다.</p>}
  </main>;
}


