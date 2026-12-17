"use client";

import {Star,Search,X,Copy,MailOpen} from "lucide-react"
import "./letters.css"
import OfficeLoading from "./loading";
import { officeFetch } from "./officeData";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import OfficeHome from "./OfficeHome";

import Link from "next/link";
import VisitorStats from "./VisitorStats";
import "./story-management.css";

function retentionDate(value:string){
  return new Date(value).toLocaleDateString("ko-KR",{timeZone:"Asia/Seoul"});
}
type Kind = "intake" | "assessment" | "story";
type Submission = {
  id: string;
  reference_code: string;
  kind: Kind;
  status: string;
  created_at: string;
  purge_at?:string|null;
  sensitiveConsent?:boolean;
  name: string | null;
  nickname: string | null;
  age_group: string | null;
  gender: string | null;
  contact: string | null;
  service: string | null;
  preferred_time: string | null;
  message: string | null;
  content_consent: boolean;
  adaptation_requested?: boolean;
  admin_note: string | null;
  client_status?: string | null;
  important?: boolean;
  reviewed_at?: string | null;
};

const tabs: Array<{ key: "all" | Kind; label: string }> = [
  { key: "all", label: "전체 접수" },
  { key: "intake", label: "상담 신청" },
  { key: "assessment", label: "심리검사 신청" },
  { key: "story", label: "사연" },
];

const kindLabel: Record<Kind, string> = {
  intake: "상담 신청",
  assessment: "심리검사 신청",
  story: "사연",
};

function isNew(item: Submission) {
  return item.kind === "story" ? !item.reviewed_at : item.status === "신규";
}

function displayName(item: Submission) {
  return item.name || item.nickname || "익명";
}

export default function AdminPage() {
  const pathname = usePathname();
  const stories=pathname==="/admin/stories";
  const [items, setItems] = useState<Submission[]>([]);
  const [auth, setAuth] = useState<"checking" | "login" | "ready">("checking");
  const [activeTab, setActiveTab] = useState<"all" | Kind>(stories?"story":"all");
  const [query, setQuery] = useState("");
  const [loginError, setLoginError] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<Submission | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [counselingOpen, setCounselingOpen] = useState(true);
  const [assessmentOpen, setAssessmentOpen] = useState(true);
  const [statusBusy, setStatusBusy] = useState(false);
  const [onlyNew, setOnlyNew] = useState(false);
  const [decisionFilter, setDecisionFilter] = useState("전체");
  const [storyFilter, setStoryFilter] = useState("전체");
  const [consented,setConsented]=useState(false),[managing,setManaging]=useState(false)
  const [onlyImportant, setOnlyImportant] = useState(false);
  const [notice, setNotice] = useState("");
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function closeDetail() {
    if (busy || (dirty && !confirm("저장하지 않은 변경사항을 버릴까요?"))) return;
    setDirty(false);
    setSelected(null);
  }
  async function openDetail(item: Submission) {
    if (busy || selected?.id === item.id || (dirty && !confirm("저장하지 않은 변경사항을 버릴까요?"))) return;
    setDirty(false);
    if (!isNew(item)) { setSelected(item); return; }
    setBusy(true);
    try {
      const response = await officeFetch("/api/admin/submissions", {method:"PATCH", headers:{"Content-Type":"application/json"}, body:JSON.stringify({id:item.id, action:"review"})});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "확인 상태를 저장하지 못했습니다.");
      const updated: Submission = result.item;
      setItems(current => current.map(entry => entry.id === item.id ? updated : entry));
      setSelected(updated);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "확인 상태를 저장하지 못했습니다.");
    } finally { setBusy(false); }
  }

  const load = useCallback(async () => {
    const home = window.location.pathname === "/admin";
    if (home) void officeFetch("/api/admin/operations").catch(() => {});
    const [response, statusResponse] = await Promise.all([
      officeFetch("/api/admin/submissions"),
      home || window.location.pathname==="/admin/stories" ? null : officeFetch("/api/admin/counseling-status").catch(() => null),
    ]);
    if (response.status === 401) {
      setAuth("login");
      return;
    }
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(result.detail || result.error || "목록을 불러오지 못했습니다.");
    }
    const loaded:Submission[]=await response.json();
    setItems(home?loaded:loaded.filter(item=>(item.kind==="story")===(window.location.pathname==="/admin/stories")));
    const params = new URLSearchParams(window.location.search);
    setQuery(params.get("find") || "");
    setOnlyNew(params.has("new"));

    if (statusResponse?.ok) {
      const status = await statusResponse.json();
      setCounselingOpen(status.counselingOpen !== false);
      setAssessmentOpen(status.assessmentOpen !== false);
    }
    setAuth("ready");
  }, []);

  useEffect(() => {
    load().catch((error) => {
      setLoginError(`관리자 자료를 불러오지 못했습니다. (${error instanceof Error ? error.message : "알 수 없는 오류"})`);
      setAuth("login");
    });
  }, [load]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setLoginError("");
    const data = new FormData(event.currentTarget);
    const response = await officeFetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: data.get("password") }),
    });
    setBusy(false);
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      setLoginError(result.error || "로그인하지 못했습니다.");
      return;
    }
    window.location.reload();
  }

  async function toggleApplicationStatus(kind: "counseling" | "assessment") {
    const nextCounselingOpen = kind === "counseling" ? !counselingOpen : counselingOpen;
    const nextAssessmentOpen = kind === "assessment" ? !assessmentOpen : assessmentOpen;
    const label = kind === "counseling" ? "개인상담" : "심리검사";
    const opening = kind === "counseling" ? nextCounselingOpen : nextAssessmentOpen;
    const message = opening
      ? `${label} 신청을 다시 받으시겠습니까? 본 사이트에 즉시 반영됩니다.`
      : `${label} 신청을 중지하시겠습니까? 본 사이트에 마감 안내가 표시되고 해당 신규 접수가 차단됩니다.`;
    if (!confirm(message)) return;
    setStatusBusy(true);
    const response = await officeFetch("/api/admin/counseling-status", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ counselingOpen: nextCounselingOpen, assessmentOpen: nextAssessmentOpen }),
    });
    setStatusBusy(false);
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      return alert(`${result.error || "상담 신청 상태를 변경하지 못했습니다."}${result.detail ? `\n${result.detail}` : ""}`);
    }
    setCounselingOpen(nextCounselingOpen);
    setAssessmentOpen(nextAssessmentOpen);
  }

  async function save(item: Submission, status: string, adminNote: string) {
    setBusy(true);
    try {
      const response = await officeFetch("/api/admin/submissions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, status, adminNote }),
      });
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || "저장하지 못했습니다. 다시 시도해 주세요.");
      const updated = { ...item, status, admin_note: adminNote, client_status: item.kind !== "story" && status === "확정" ? item.client_status || "진행" : item.client_status };
      setItems((current) => current.map((entry) => entry.id === item.id ? updated : entry));
      setSelected(updated);
      setDirty(false);
      setNotice(item.kind !== "story" && status === "확정" ? "✓ 확정했어요. 내담자 관리에서 상담을 이어갈 수 있습니다." : "✓ 변경사항을 저장했어요");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "저장하지 못했습니다. 연결을 확인해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleImportant(item: Submission) {
    if (busy) return;
    setBusy(true);
    try {
      const important = !item.important;
      const response = await officeFetch("/api/admin/submissions", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item.id, important }) });
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || "별표를 저장하지 못했습니다.");
      setItems(current => current.map(entry => entry.id === item.id ? { ...entry, important } : entry));
      setSelected(current => current?.id === item.id ? { ...current, important } : current);
      setNotice(important ? "★ 중요 사연으로 표시했어요" : "중요 표시를 해제했어요");
    } catch (error) { setNotice(error instanceof Error ? error.message : "별표를 저장하지 못했습니다."); }
    finally { setBusy(false); }
  }

  async function remove(item: Submission) {
    if (!confirm(`${displayName(item)} 접수를 정말 삭제하시겠습니까?\n삭제 후 복구할 수 없습니다.`)) return;
    const response = await officeFetch(`/api/admin/submissions?id=${encodeURIComponent(item.id)}`, { method: "DELETE" });
    if (!response.ok) return alert((await response.json().catch(() => ({}))).error || "삭제하지 못했습니다.");
    setDirty(false);
    setSelected(null);
    setSelectedIds((current) => {
      const next = new Set(current);
      next.delete(item.id);
      return next;
    });
    await load();
  }

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.filter((item) => {
      if(consented&&!item.content_consent)return false;
      if (onlyNew && !isNew(item)) return false;
      if (activeTab === "story" && ((onlyImportant && !item.important) || (storyFilter !== "전체" && item.status !== storyFilter))) return false;
      if (activeTab !== "story" && decisionFilter !== "전체" && (item.kind === "story" || item.status !== decisionFilter)) return false;
      if (activeTab !== "all" && item.kind !== activeTab) return false;
      if (!needle) return true;
      return [item.reference_code, item.name, item.nickname, item.age_group, item.gender, item.contact, item.service, item.message,item.admin_note]
        .some((value) => value?.toLowerCase().includes(needle));
    });
  }, [activeTab, items, query, onlyNew, decisionFilter, storyFilter, onlyImportant,consented]);

  const selectedItems = useMemo(
    () => items.filter((item) => selectedIds.has(item.id)),
    [items, selectedIds],
  );

  const allFilteredSelected = filtered.length > 0 && filtered.every((item) => selectedIds.has(item.id));

  function toggleSelected(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllFiltered() {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (allFilteredSelected) filtered.forEach((item) => next.delete(item.id));
      else filtered.forEach((item) => next.add(item.id));
      return next;
    });
  }

  async function removeSelected() {
    if (selectedItems.length === 0 || busy) return;

    const first = selectedItems[0];
    const message = selectedItems.length === 1
      ? `${displayName(first)} 접수를 정말 삭제하시겠습니까?\n삭제 후 복구할 수 없습니다.`
      : `${displayName(first)} 외 ${selectedItems.length - 1}건을 정말 삭제하시겠습니까?\n삭제 후 복구할 수 없습니다.`;

    if (!confirm(message)) return;

    setBusy(true);
    const results = await Promise.all(
      selectedItems.map(async (item) => {
        try {
          const response = await officeFetch(`/api/admin/submissions?id=${encodeURIComponent(item.id)}`, { method: "DELETE" });
          return { id: item.id, ok: response.ok };
        } catch {
          return { id: item.id, ok: false };
        }
      }),
    );
    setBusy(false);

    const failedIds = new Set(results.filter((result) => !result.ok).map((result) => result.id));
    setSelectedIds(failedIds);
    await load();

    if (failedIds.size > 0) {
      alert(`${selectedItems.length - failedIds.size}건은 삭제했지만 ${failedIds.size}건은 삭제하지 못했습니다. 다시 시도해 주세요.`);
    }
  }

  function exportCsv() {
    const rows = [
      ["접수번호", "접수일시", "종류", "상태", "이름·닉네임", "연령대", "성별", "연락처", "서비스", "희망시간", "내용", "콘텐츠동의", "관리자메모", "중요 사연", "각색 요청"],
      ...filtered.map((item) => [
        item.reference_code,
        item.created_at,
        kindLabel[item.kind],
        item.status,
        item.name || item.nickname || "",
        item.age_group || "",
        item.gender || "",
        item.contact || "",
        item.service || "",
        item.preferred_time || "",
        item.message || "",
        item.content_consent ? "동의" : "미동의",
        item.admin_note || "",
        item.kind === "story" && item.important ? "중요" : "",
        item.kind === "story" && item.adaptation_requested ? "각색 요청" : "",
      ]),
    ];
    const csv = "\uFEFF" + rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `aude-submissions-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  if (auth === "checking") {
    return <main className="adminShell adminDesign"><OfficeLoading /></main>;
  }

  if (auth === "login") {
    return (
      <main className="adminShell adminDesign">
        <section className="adminLogin">
          <Link href="/" className="adminBrand">AUDE</Link>
          <p className="sectionNumber">PRIVATE OFFICE</p>
          <h1>관리자 로그인</h1>
          <p>접수된 사연과 상담 신청은 관리자만 확인할 수 있습니다.</p>
          <form onSubmit={login}>
            <label>관리자 비밀번호<input name="password" type="password" autoComplete="current-password" required autoFocus /></label>
            {loginError && <p className="adminError">{loginError}</p>}
            <button type="submit" disabled={busy}>{busy ? "확인 중…" : "로그인"}</button>
          </form>
          <Link href="/" className="adminBack">← 아우데 홈페이지로</Link>
        </section>
      </main>
    );
  }

  if(stories){
    const filters=["전체","신규","미답장","답장 완료","답장 안 함"]
    const current=onlyNew?"신규":storyFilter
    const choose=(v:string)=>{setOnlyNew(v==="신규");setStoryFilter(v==="신규"?"전체":v)}
    return <main className="letters" data-office-dirty={dirty} data-office-busy={busy}>
      <header><h1>사연 관리</h1>
        <label className="letterSearch"><Search size={17}/><input type="search" aria-label="사연 검색" placeholder="닉네임, 사연, 메모 검색" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      </header>
      <nav aria-label="사연 분류">{filters.map(v=><button key={v} aria-pressed={current===v} onClick={()=>choose(v)}>{v} <small>{items.filter(i=>v==="전체"||(v==="신규"?isNew(i):i.status===v)).length}</small></button>)}</nav>
      <div className="letterTools">
        <button aria-pressed={onlyImportant} onClick={()=>setOnlyImportant(!onlyImportant)}><Star size={15} fill={onlyImportant?"currentColor":"none"}/>중요</button>
        <button aria-pressed={consented} onClick={()=>setConsented(!consented)}>콘텐츠 활용 동의</button>
        <span>{filtered.length}건</span>
        <button onClick={()=>{setManaging(!managing);setSelectedIds(new Set())}}>{managing?"완료":"목록 편집"}</button>
      </div>
      {managing&&<div className="letterTools"><button onClick={toggleAllFiltered}>{allFilteredSelected?"선택 해제":"전체 선택"}</button><button disabled={busy||!selectedIds.size} onClick={removeSelected}>선택 삭제 ({selectedIds.size})</button><button onClick={exportCsv}>목록 CSV 저장</button></div>}
      <section className="letterList" aria-label="사연 목록">
        {!filtered.length&&<div className="letterEmpty"><MailOpen size={28}/><p>{items.length?"조건에 맞는 사연이 없습니다.":"아직 도착한 사연이 없습니다."}</p>{!!items.length&&<button onClick={()=>{choose("전체");setQuery("");setOnlyImportant(false);setConsented(false)}}>필터 초기화</button>}</div>}
        {filtered.map(i=><article key={i.id} data-new={isNew(i)}>
          {managing?<input type="checkbox" aria-label={displayName(i)+" 선택"} checked={selectedIds.has(i.id)} onChange={()=>toggleSelected(i.id)}/>:<button className="letterStar" aria-label={displayName(i)+" 중요 표시"} aria-pressed={!!i.important} disabled={busy} onClick={()=>toggleImportant(i)}><Star size={17} fill={i.important?"currentColor":"none"}/></button>}
          <button className="letterOpen" onClick={()=>openDetail(i)}>
            <span><b>{displayName(i)}</b><small>{[i.age_group,i.gender].filter(Boolean).join(" · ")}</small></span>
            <span><strong>{i.message||"내용 없음"}</strong><small>{i.content_consent?"콘텐츠 활용 동의":"활용 미동의"}{i.adaptation_requested?" · 각색 요청":""}{i.admin_note?" · 메모 있음":""}{i.purge_at&&Date.parse(i.purge_at)-Date.now()<30*86400000&&" · 파기 예정 "+retentionDate(i.purge_at)}</small></span>
            <time>{retentionDate(i.created_at)}</time><span data-wait={i.status==="미답장"&&!!i.contact}>{!i.contact&&i.status==="미답장"?"주소 없음":i.status}</span>
          </button>
        </article>)}
      </section>
      {!selected&&notice&&<div className="adminToast" role="status">{notice}</div>}
      {selected&&<LetterReader key={selected.id} item={selected} busy={busy} close={closeDetail} save={save} remove={remove} mark={toggleImportant} dirty={setDirty} notice={notice} notify={setNotice}/>}
    </main>
  }
  if (pathname === "/admin") {
    return <main className="adminShell adminDesign">

      <OfficeHome entries={items.map(item => ({
        id: item.id, code: item.reference_code, name: displayName(item),
        date: item.created_at, kind: kindLabel[item.kind], fresh: isNew(item), status: item.status
      }))} />
    </main>;
  }

  return (
    <main data-office-dirty={dirty} data-office-busy={busy} className={`adminShell adminDesign intakeWorkspace ${selected ? "hasDetail" : ""}`}>


      <section className="adminDashboard">
        <div className="adminTitle intakeTitle">
          <div><h1>{stories?"사연 관리":"신청 기록"}</h1><button className={`intakeUnread ${onlyNew ? "active" : ""}`} onClick={() => { setActiveTab(stories?"story":"all"); setDecisionFilter("전체"); setOnlyNew(!onlyNew); }} aria-pressed={onlyNew}>신규 <strong>{items.filter(isNew).length}건</strong></button></div>
          <div hidden={stories}><div className="intakeStatusToggles"><button className={counselingOpen ? "open" : "closed"} type="button" disabled={statusBusy} onClick={() => toggleApplicationStatus("counseling")}><i />상담 {counselingOpen ? "받는 중" : "중지"}</button><button className={assessmentOpen ? "open" : "closed"} type="button" disabled={statusBusy} onClick={() => toggleApplicationStatus("assessment")}><i />검사 {assessmentOpen ? "받는 중" : "중지"}</button></div></div>
        </div>
        <section className="intakePanel" aria-label="접수 목록">
        <div className="adminToolbar" style={stories?{display:"none"}:undefined}>
          <div className="adminTabs">
            {tabs.filter(t=>stories?t.key==="story":t.key!=="story").map((tab) => (
              <button key={tab.key} className={`kindTab kind-${tab.key} ${activeTab === tab.key ? "active" : ""}`} aria-pressed={activeTab === tab.key} onClick={() => { setActiveTab(tab.key); setOnlyNew(false); setDecisionFilter("전체"); }}>
                {tab.label}<span>{tab.key === "all" ? items.length : items.filter((item) => item.kind === tab.key).length}</span>
              </button>
            ))}
          </div>

        </div>

        <div className="intakeFilterbar">
        {activeTab !== "story" && <div className="decisionFilters">{["전체", "신규", "확인", "보류", "확정", "거절"].map((value) => <button key={value} className={decisionFilter === value ? "active" : ""} aria-pressed={decisionFilter === value} onClick={() => { setOnlyNew(false); setDecisionFilter(value); }}>{value}<span>{items.filter((i) => i.kind !== "story" && (activeTab === "all" || i.kind === activeTab) && (value === "전체" || i.status === value)).length}</span></button>)}</div>}
        {activeTab === "story" && <div className="storyManagementFilters">
          <button className={onlyImportant ? "active" : ""} aria-pressed={onlyImportant} onClick={() => setOnlyImportant(!onlyImportant)}>★ 중요</button>
          <div>{["전체", "미답장", "답장 완료", "답장 안 함"].map(value => <button key={value} className={storyFilter === value ? "active" : ""} aria-pressed={storyFilter === value} onClick={() => setStoryFilter(value)}>{value}<span>{items.filter(item => item.kind === "story" && (!onlyImportant || item.important) && (value === "전체" || item.status === value)).length}</span></button>)}</div>
        </div>}

          <div className="adminActions">
            <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="접수 검색" placeholder="사연 검색" />
            {activeTab !== "story" && <button aria-pressed={onlyNew} className={onlyNew ? "newFilter active" : "newFilter"} onClick={() => { setDecisionFilter("전체"); setOnlyNew(!onlyNew); }}>신규만 보기</button>}
            <button onClick={exportCsv}>CSV 저장</button>
          </div>
        </div>

        {filtered.length > 0 && (
          <div className="bulkBar">
            <label className="bulkSelectAll">
              <input type="checkbox" checked={allFilteredSelected} onChange={toggleAllFiltered} />
              <span>{allFilteredSelected ? "현재 목록 선택 해제" : "현재 목록 전체 선택"}</span>
            </label>
            <div className="bulkBarActions">
              {selectedIds.size > 0 && <strong>{selectedIds.size}건 선택</strong>}
              {selectedIds.size > 0 && <button type="button" onClick={() => setSelectedIds(new Set())}>선택 해제</button>}
              <button className="bulkDelete" type="button" disabled={selectedIds.size === 0 || busy} onClick={removeSelected}>
                {busy && selectedIds.size > 0 ? "삭제 중…" : "선택 삭제"}
              </button>
            </div>
          </div>
        )}

        <div className="intakeTableHeading" aria-hidden="true"><span /><div><span>접수 유형</span><span>이름 / 내용</span><span>접수일</span><span>상태</span></div></div>
        <div className="adminList">
          {filtered.length === 0 && <div className="adminEmpty">{items.length ? "검색 조건에 맞는 접수가 없어요. 검색어나 필터를 바꿔보세요." : "새로운 접수가 들어오면 여기에 표시됩니다."}</div>}
          {filtered.map((item) => {
            const storyMeta = item.kind === "story" ? [item.age_group, item.gender].filter(Boolean).join(" · ") : "";
            const isChecked = selectedIds.has(item.id);
            return (
              <div className={`submissionRow kind-${item.kind} ${item.kind === "story" ? "storySubmissionRow" : ""} ${isChecked ? "submissionRowSelected" : ""} ${selected?.id === item.id ? "isViewing" : ""}`} key={item.id}>
                <label className="submissionSelect" title={`${displayName(item)} 선택`}>
                  <input type="checkbox" checked={isChecked} onChange={() => toggleSelected(item.id)} />
                  <span aria-hidden="true" />
                </label>
                {item.kind === "story" ? <button className={`storyStar ${item.important ? "active" : ""}`} type="button" disabled={busy} aria-pressed={!!item.important} aria-label={`${displayName(item)} 중요 사연 ${item.important ? "해제" : "표시"}`} onClick={() => toggleImportant(item)}>{item.important ? "★" : "☆"}</button> : <span className="storyStarSpacer" aria-hidden="true" />}
                <button className="submissionOpen" type="button" onClick={() => openDetail(item)} aria-expanded={selected?.id === item.id}>
        <span className={`submissionKind ${item.kind}`}>{kindLabel[item.kind]}</span>
                  <span className="submissionMain">
                    <strong>{displayName(item)}{item.kind === "story" && item.adaptation_requested && <span className="adaptationBadge">기존 각색 요청</span>}</strong>
                    <small>{storyMeta ? `${storyMeta} · ${item.message || "사연 내용 없음"}` : item.message || "신청 내용 없음"}</small>
                  </span>
                  <span className="submissionDate">{new Date(item.created_at).toLocaleDateString("ko-KR")}<small>{item.reference_code}</small>{item.purge_at && <small className={Date.parse(item.purge_at)-Date.now()<=30*86400000?"purgeSoon":""}>파기 {retentionDate(item.purge_at)}</small>}</span>
                  <span className={`submissionStatus status-${item.status.replace(" ", "-")}`}>{item.status}</span>
                </button>
              </div>
            );
          })}
        </div>
        </section>
        <p className="intakeListFootnote">{filtered.length}건 표시 · 상세 내용을 열면 확인 상태로 바뀝니다.</p>
        <VisitorStats />
      </section>

      {notice && <div className="adminToast" role="status">{notice}</div>}
      {selected && <SubmissionModal key={selected.id} item={selected} busy={busy} onClose={closeDetail} onSave={save} onDelete={remove} onDirty={setDirty} onNotice={setNotice} />}
    </main>
  );
}

function SubmissionModal({ item, busy, onClose, onSave, onDelete, onDirty, onNotice }: {
  item: Submission;
  busy: boolean;
  onDirty: (dirty: boolean) => void;
  onNotice: (message: string) => void;
  onClose: () => void;
  onSave: (item: Submission, status: string, note: string) => void;
  onDelete: (item: Submission) => void;
}) {
  const [status, setStatus] = useState(item.status);
  const [note, setNote] = useState(item.admin_note || "");

  const closeRef = useRef<HTMLButtonElement>(null);
  const closeHandler = useRef(onClose);
  closeHandler.current = onClose;
  const [reply,write]=useState(""),[sending,send]=useState(false),[feedback,tell]=useState("")
  const changed = status !== item.status || note !== (item.admin_note || "");
  useEffect(() => { onDirty(changed||!!reply||sending); }, [changed, reply,sending,onDirty]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape"&&!sending) closeHandler.current();
    };
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("keydown", escape);
      previous?.focus();
    };
  }, [sending]);
  async function deliverReply(){
    if(!reply.trim()||sending||!confirm(item.contact+' 주소로 답장을 보낼까요?'))return
    send(true);tell('')
    try{const r=await officeFetch('/api/admin/story-reply',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:item.id,text:reply})})
    const v=await r.json();tell(v.message)
    if(r.ok){write('');setStatus('답장 완료');onSave(item,'답장 완료',note)}
    }catch{tell('전송 결과를 확인하지 못했습니다. 발송 내역을 확인해 주세요.')}finally{send(false)}
  }
  async function copy(value: string) {
    try { await navigator.clipboard.writeText(value); onNotice("✓ 복사했어요"); }
    catch { onNotice("복사하지 못했습니다. 내용을 직접 선택해 주세요."); }
  }
  return (
    <div className="submissionDrawerWrap" onClick={e=>{if(e.target===e.currentTarget&&!sending)onClose()}}>
      <section className={`adminModal submissionDrawer kind-${item.kind}`} role="dialog" aria-label="접수 상세">
        <button ref={closeRef} className="adminModalClose" disabled={busy||sending} onClick={onClose} aria-label="닫기">×</button>
        {item.kind==="story"&&<><h2>{displayName(item)}</h2><small>{retentionDate(item.created_at)} · {item.status}</small><p className="storyRead">{item.message}</p>
        {item.contact?<><strong>{item.contact}</strong><textarea className="replyText" aria-label="답장" placeholder="답장 작성" rows={7} value={reply} disabled={sending} maxLength={12000} onChange={e=>write(e.target.value)}/><button className="replySend" disabled={busy||sending||!reply.trim()||item.status==='답장 완료'} onClick={deliverReply}>{sending?'전송 중…':item.status==='답장 완료'?'답장 완료':'메일 전송'}</button></>:<small>답장 주소 없음</small>}
        {feedback&&<p role="status">{feedback}</p>}</>}
        <details open={item.kind!=='story'}><summary>상세정보 · 메모</summary>
        <span className={`submissionKind ${item.kind}`}>{kindLabel[item.kind]}</span><p className="sectionNumber">{item.reference_code}</p>
        <h2>{displayName(item)}</h2>
        <div className="detailQuickActions">
          {item.contact && <button onClick={() => copy(item.contact!)}>{item.kind === "story" ? "이메일 복사" : "연락처 복사"}</button>}
          {item.kind === "story" && item.contact && <a href={`mailto:${item.contact}?subject=${encodeURIComponent("보내주신 사연에 답장드립니다 · 아우데")}`}>메일로 답장하기 ↗</a>}
          <button onClick={() => copy([item.reference_code, displayName(item), item.contact, item.message].filter(Boolean).join("\n"))}>접수 내용 복사</button>
        </div>
        <div className="submissionDetails">
          <Detail label="구분" value={kindLabel[item.kind]} />
          <Detail label="접수일시" value={new Date(item.created_at).toLocaleString("ko-KR")} />
          <Detail label="보관" value={item.purge_at?"파기 예정 "+retentionDate(item.purge_at):item.client_status?"확정 내담자":"기존 접수 · 보관 여부 검토"}/>
          <Detail label="건강정보 이용" value={item.sensitiveConsent?"동의":"동의 기록 없음"}/>
          <Detail label="연령대" value={item.age_group} />
          {item.kind === "story" && <Detail label="성별" value={item.gender} />}
          <Detail label={item.kind === "story" ? "답장받을 이메일" : "연락처"} value={item.contact || (item.kind === "story" ? "입력된 이메일이 없습니다." : null)} />
          <Detail label="상담 유형" value={item.service} />
          <Detail label="희망 시간" value={item.preferred_time} />
          {item.kind!=="story"&&<Detail label="신청 이유" value={item.message} wide />}
          {item.kind === "story" && item.adaptation_requested && <Detail label="기존 각색 요청" value="접수 당시 인물 관계나 상황 등 일부 내용을 바꾸어 소개해 달라고 요청했습니다. 콘텐츠 제작 시 이 요청을 확인해 주세요." wide />}
          {item.kind === "story" && <Detail label="콘텐츠 활용" value={item.content_consent ? "동의" : "동의하지 않음"} />}
        </div>
        <label className="adminField">상태<select disabled={busy || (item.kind !== "story" && !!item.client_status)} value={status} onChange={(event) => setStatus(event.target.value)}>
          {(item.kind === "story" ? ["미답장", "답장 완료", "답장 안 함"] : ["확인", "보류", "확정", "거절"]).map((value) => <option key={value}>{value}</option>)}
        </select></label>

        {item.kind !== "story" && <p className="editHint">{item.client_status ? "확정된 내담자의 상담·휴식·종결은 내담자 화면에서 관리합니다." : "확정으로 저장하면 내담자로 등록되고 상담 중으로 전환됩니다."}</p>}
        <label className="adminField">관리자 메모<textarea disabled={busy} value={note} onChange={(event) => setNote(event.target.value)} maxLength={2000} /></label>
        <p className="editHint" role="status">{changed ? "저장하지 않은 변경사항이 있어요" : "모든 변경사항이 저장되어 있어요"}</p>
        <div className="adminModalActions">
          <button className="danger" disabled={busy} onClick={() => onDelete(item)}>{item.kind==="story"?"원문 즉시 파기":"삭제"}</button>
          <div className="modalRightActions">
            {item.client_status && <Link className="clientConvert" href={`/admin/clients?client=${encodeURIComponent(item.id.slice("counseling:".length))}`}>내담자 기록 열기 ↗</Link>}
            <button className="save" disabled={busy || !changed} onClick={() => onSave(item, status, note)}>{busy ? "저장 중…" : "변경사항 저장"}</button>
          </div>
        </div></details>
      </section>
    </div>
  );
}

function Detail({ label, value, wide = false }: { label: string; value: string | null; wide?: boolean }) {
  if (!value) return null;
  return <div className={wide ? "detailWide" : ""}><dt>{label}</dt><dd>{value}</dd></div>;
}








function LetterReader({item:i,busy,close,save,remove,mark,dirty,notice,notify}:{
  item:Submission;busy:boolean;close:()=>void;save:(i:Submission,s:string,n:string)=>void;
  remove:(i:Submission)=>void;mark:(i:Submission)=>void;dirty:(v:boolean)=>void;notice:string;notify:(s:string)=>void
}){
  const ref=useRef<HTMLDialogElement>(null)
  const [note,setNote]=useState(i.admin_note||"")
  const [status,setStatus]=useState(i.status)
  const changed=note!==(i.admin_note||"")||status!==i.status
  useEffect(()=>{dirty(changed)},[changed,dirty])
  useEffect(()=>{const d=ref.current!;d.showModal();return ()=>d.close()},[])
  async function copy(value:string,label:string){
    try{await navigator.clipboard.writeText(value);notify(label+" 복사 완료")}
    catch{notify("복사할 내용을 직접 선택해 주세요.")}
  }
  return <dialog ref={ref} className="letterReader" aria-label="사연 읽기" onCancel={e=>{e.preventDefault();close()}}>
    <header><button aria-label="중요 표시" disabled={busy} aria-pressed={!!i.important} onClick={()=>mark(i)}><Star size={19} fill={i.important?"currentColor":"none"}/></button>{i.reference_code}<button aria-label="닫기" onClick={close}><X size={21}/></button></header>
    <div className="letterBody">
      <h2>{displayName(i)}</h2>
      <small>{[i.age_group,i.gender,retentionDate(i.created_at)+" 접수",i.purge_at&&retentionDate(i.purge_at)+" 파기 예정"].filter(Boolean).join(" · ")}</small>
      <div className="letterConsent" data-ok={i.content_consent}>{i.content_consent?"콘텐츠 활용 동의":"콘텐츠 활용 미동의"}{i.adaptation_requested?" · 각색 요청":""}</div>
      <p>{i.message}</p>
      <button disabled={!i.message} onClick={()=>copy(i.message||"","사연 원문")}><Copy size={14}/>원문 복사</button>
      <section><h3>답장</h3>
        {i.contact?<><div className="letterAddress">{i.contact}<button onClick={()=>copy(i.contact!,"이메일 주소")}>주소 복사</button></div>
        <a href="https://mail.naver.com/" target="_blank" rel="noreferrer">네이버 메일 열기 ↗</a>
        <small>audecounseling@naver.com에서 직접 보낸 뒤 답장 상태를 저장해 주세요.</small></>:<small>보낸 분이 답장받을 주소를 남기지 않았습니다.</small>}
        <div className="letterStates">{["미답장","답장 완료","답장 안 함"].map(s=><button key={s} disabled={busy} aria-pressed={status===s} onClick={()=>setStatus(s)}>{s}</button>)}</div>
      </section>
      <label>관리자 메모<textarea rows={3} maxLength={2000} placeholder="다시 읽고 싶은 대목이나 방송 주제를 적어두세요." disabled={busy} value={note} onChange={e=>setNote(e.target.value)}/></label>
    </div>
    <footer><button disabled={busy} onClick={()=>remove(i)}>원문 파기</button><small role="status">{notice||(changed?"저장 전":"")}</small><button disabled={!changed||busy} onClick={()=>save(i,status,note)}>저장</button></footer>
  </dialog>
}
