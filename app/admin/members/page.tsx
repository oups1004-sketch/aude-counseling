import {maskedContact} from "../../account/contact";
import { ArrowUpRight, ChevronRight, Contact, Search, SearchX, RotateCw, UserRoundPlus } from "lucide-react";
import styles from "./directory.module.css";
import Profile,{ageLabel} from "./Profile";
import Admit from "./Admit";
import Row from "./Row";
import { redirect } from "next/navigation";
import { admin } from "../../lib/tat";
import { supabaseAdminRequest } from "../../lib/supabase";

export type Member = {application?:{id:string;body:string};linked_case?:string;stage?:string;birth_date?:string;region?:string;gender?:string;case_no:string; id:string; name:string; phone:string;phone_verified_at?:string|null;email?:string|null; created_at:string; preview:boolean};
export default async function Members({searchParams}:{searchParams:Promise<{tab?:string;q?:string;member?:string;error?:string;saved?:string}>}) {
  const query=await searchParams;
  const term = typeof query.q === "string" ? query.q.trim().toUpperCase() : "";
  if (!(await admin())) redirect("/admin");
  const unread = new Map<string,number>();
  let members:Member[] | null = null;
  try {
    const filter=query.member && /^[a-f0-9-]{36}$/.test(query.member)?"&id=eq."+query.member:term?"&case_no=eq."+encodeURIComponent(term):"";
    const response = await supabaseAdminRequest("/rest/v1/aude_members?select=id,name,phone,email,phone_verified_at,created_at,preview,case_no,gender,birth_date,region,linked_case&order=created_at.desc&limit=1000"+filter);
    const alerts = await supabaseAdminRequest("/rest/v1/member_preview_items?select=client_id&sender=eq.client&seen=is.false&order=sent_at.desc");
    for (const row of await alerts.json()) {
      unread.set(row.client_id, (unread.get(row.client_id) ?? 0) + 1);
    }
    const list:Member[] = await response.json();
    if(list.length){
      const [status,requests]:[{id:string;stage:string}[],{client_id:string;id:string;body:string}[]]=await Promise.all([
        supabaseAdminRequest('/rest/v1/aude_member_progress?select=id,stage'+(query.member&&list.length===1?'&id=eq.'+list[0].id:'')).then(r=>r.json()),
        supabaseAdminRequest('/rest/v1/aude_latest_application?select=client_id,id,body&order=sent_at.desc'+(list.length===1?'&client_id=eq.'+list[0].id:'')).then(r=>r.json())
      ])
      for(const m of list){
        m.stage=status.find(r=>r.id===m.id)?.stage
        m.application=requests.find(r=>r.client_id===m.id)
      }
    }
    members = list.sort((a,b)=>Number(unread.has(b.id))-Number(unread.has(a.id)));
  } catch {
    // Keep the preview link accessible before the migration is installed.
  }
  const selected = members?.find(m=>m.id===query.member);
  if (selected) return <Profile m={selected} tab={query.tab} error={query.error} saved={query.saved}/>
  const EmptyIcon = !members ? RotateCw : term ? SearchX : Contact;
  return <main className={styles.directory}>
    <div className={styles.top}>
      <h1 className={styles.title}>회원 관리</h1>
      <nav aria-label="회원 화면 바로가기">
        <a href="/admin/inbox">비회원 신청</a><a href="/account?mode=signup"><UserRoundPlus size={16}/>회원가입 미리보기</a>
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
        <span>회원명</span><span>사례번호</span><span>성별 · 나이</span><span>거주지역</span><span>신청 · 등록</span>
      </div>
      {!members?.length ? <div className={styles.empty}>
        <div><EmptyIcon size={29} strokeWidth={1.6}/></div>
        <strong>{!members ? "회원 목록을 불러오지 못했어요" : term ? "일치하는 사례번호가 없어요" : "아직 가입한 회원이 없어요"}</strong>
        {!members ? <a href={term ? "/admin/members?q="+encodeURIComponent(term) : "/admin/members"}>다시 시도</a>
          : term ? <a href="/admin/members">회원 목록 보기</a>
          : <p>첫 회원이 가입하면 여기에 표시됩니다.</p>}
      </div> : members.map(member => <Row style={styles.row} key={member.id} href={"/admin/members?member="+member.id}>
        <a href={"/admin/members?member="+member.id}><strong><i aria-hidden="true">{member.name.slice(0,1)}</i>{member.name}{member.preview&&<small>테스트</small>}</strong></a>
        <span>{member.case_no}</span>
        <span>{member.gender} · {ageLabel(member.birth_date)}</span><span>{member.region||"—"}</span>
        <span className={styles.admission}>{unread.has(member.id)&&<b>새 소식 {unread.get(member.id)}</b>}
        {member.linked_case?<a href={'/admin/clients?client='+member.linked_case}>내담자 보기 <ChevronRight size={16}/></a>:member.application?<><a href={'/admin/members?member='+member.id}>{member.application.body.startsWith("개인상담")?"개인상담":"심리검사"}</a><Admit member={member.id} request={member.application.id}/></>:"미신청"}</span>
      </Row>)}
    </section>
    {members && members.length > 0 && <p className={styles.note}>{!term && members.length === 1000 && "최근 가입 1,000명 · "}새 소식이 있는 회원부터 표시합니다.</p>}
  </main>;
}



