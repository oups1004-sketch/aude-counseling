"use client";

import Room, {roomRequest} from "../../room/Room";
import OfficeLoading from "../loading";
import { officeFetch } from "../officeData";
import StudentVerification from "../StudentVerification";
import type { StudentVerification as Verification } from "../../lib/student-verification";

import Link from "next/link";
import AssessmentRecords, { AssessmentRecord } from "../AssessmentRecords";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

type SessionRecord = { id: string; date: string; sessionNo: number; summary: string; nextPlan: string };
type Client = {
  id: string;
  studentVerification: Verification | null;
  clientCode: string;
  name: string;
  contact: string | null;
  ageGroup: string | null;
  service: string | null;
  status: string;
  startedAt: string;
  nextSessionAt: string | null;
  complaint?:string;
  memo: string | null;
  assessments: AssessmentRecord[];
  sessions: SessionRecord[];
  sessionCount: number;
  sourceReason: string | null;
};

const statuses = ["진행", "휴식", "종결"];

export default function ClientsPage() {
  const [unread, setUnread] = useState<string[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [auth, setAuth] = useState<"checking" | "ready" | "login">("checking");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Client | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const response = await officeFetch("/api/admin/clients", { cache: "no-store" });
    if (response.status === 401) return setAuth("login");
    if (!response.ok) throw new Error("load failed");
    const list: Client[] = await response.json();
    setClients(list);
    const requested = new URLSearchParams(window.location.search).get("client");
    if (requested) setSelected(list.find((c) => c.id === requested) || null);
    setAuth("ready");
  }, []);

  useEffect(() => { load().catch(() => setAuth("login")); }, [load]);

  useEffect(() => {
    if (auth !== "ready" || selected) return;
    let active = true;
    const refresh = () => {
      if (!document.hidden) roomRequest("unread", "office")
        .then(ids => { if (active) setUnread(ids); }).catch(() => {});
    };
    refresh();
    const timer = setInterval(refresh, 30000);
    return () => { active = false; clearInterval(timer); };
  }, [auth, selected]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return clients;
    return clients.filter((client) => [client.clientCode, client.name, client.contact, client.service, client.memo]
      .some((value) => value?.toLowerCase().includes(needle)));
  }, [clients, query]);

  const upcoming = useMemo(() => clients
    .filter((client) => client.nextSessionAt && client.status !== "종결")
    .sort((a, b) => String(a.nextSessionAt).localeCompare(String(b.nextSessionAt))), [clients]);

  if (auth === "checking") return <main className="adminShell adminDesign"><OfficeLoading /></main>;
  if (auth === "login") return <main className="adminShell adminDesign"><section className="adminLogin"><Link href="/admin" className="adminBrand">AUDE</Link><h1>로그인이 필요합니다.</h1><p>관리자 페이지에서 로그인한 뒤 이용해 주세요.</p><Link href="/admin" className="adminBack">← 관리자 로그인</Link></section></main>;

  return (
    <main className="adminShell adminDesign">

      <section className="adminDashboard workspacePage">
        <div className="workspaceHeading">
          <div><h1>내담자 관리</h1><p>접수에서 확정한 내담자의 기본정보, 다음 상담일과 회기 기록을 관리합니다.</p></div>
          <Link className="clientConvert" href="/admin/inbox">접수에서 확정하기 ↗</Link>
        </div>

        <div className="workspaceMetrics">
          <Metric value={clients.filter((c) => c.status === "진행").length} label="상담 중" />
          <Metric value={upcoming.length} label="예정 상담" />
          <Metric value={clients.reduce((sum, c) => sum + c.sessionCount, 0)} label="기록된 회기" />
          <Metric value={clients.filter((c) => c.status === "종결").length} label="종결" />
        </div>

        <div className="clientToolbar"><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="내담자 코드·이름·연락처 검색" /></div>

        {upcoming.length > 0 && (
          <section className="upcomingStrip">
            <strong>다가오는 상담</strong>
            <div>{upcoming.slice(0, 4).map((client) => <button key={client.id} onClick={() => setSelected(client)}><span>{formatDateTime(client.nextSessionAt)}</span><b>{client.name}</b></button>)}</div>
          </section>
        )}

        <div className="clientTable">
          <div className="clientTableHead"><span>내담자</span><span>상태</span><span>최근 회기</span><span>다음 상담</span></div>
          {filtered.length === 0 && <div className="adminEmpty">등록된 내담자가 없습니다.</div>}
          {filtered.map((client) => (
            <button className="clientRow" key={client.id} onClick={() => setSelected(client)}>
              <span className="clientIdentity"><b>{client.name}</b>{unread.includes(client.id) && <small className="roomUnread">새 메시지</small>}<small>{client.clientCode}{client.service ? ` · ${client.service}` : ""}</small></span>
              <span><em className={`clientStatus status-${client.status}`}>{client.status === "진행" ? "상담 중" : client.status}</em></span>
              <span>{client.sessionCount ? `${client.sessionCount}회기` : "기록 없음"}</span>
              <span className="clientStudentCell"><span>{client.nextSessionAt ? formatDateTime(client.nextSessionAt) : "미정"}</span>{client.studentVerification && <em className="studentBadge">{client.studentVerification.kind}</em>}</span>
            </button>
          ))}
        </div>
      </section>

      {selected && <ClientModal key={selected.id} onVerificationChange={v=>{setClients(cs=>cs.map(c=>c.id===selected.id?{...c,studentVerification:v}:c));setSelected(c=>c?{...c,studentVerification:v}:c);}} client={selected} busy={busy} setBusy={setBusy} onClose={() => setSelected(null)} onAssessmentsChange={records=>{setClients(cs=>cs.map(c=>c.id===selected.id?{...c,assessments:records}:c));setSelected(c=>c?{...c,assessments:records}:c);}} onSaved={async () => { await load(); setSelected(null); }} />}
    </main>
  );
}


function Metric({ value, label }: { value: number; label: string }) {
  return <div className="workspaceMetric"><strong>{value}</strong><span>{label}</span></div>;
}

function ClientModal({ client, busy, setBusy, onClose, onSaved, onAssessmentsChange, onVerificationChange }: { onVerificationChange:(v:Verification|null)=>void; client: Client; busy: boolean; setBusy: (v: boolean) => void; onClose: () => void; onSaved: () => void; onAssessmentsChange:(records:AssessmentRecord[])=>void }) {
  const [name, setName] = useState(client.name);
  const [contact, setContact] = useState(client.contact || "");
  const [status, setStatus] = useState(client.status);
  const [nextSessionAt, setNextSessionAt] = useState(toLocalInput(client.nextSessionAt));
  const [complaint,setComplaint]=useState(client.complaint||"");
  const [memo, setMemo] = useState(client.memo || "");
  const [roomDirty, setRoomDirty] = useState(false);
  const [assessmentDirty, setAssessmentDirty] = useState(false);
  const [studentDirty, setStudentDirty] = useState(false);
  function close() { if (!busy && (!(roomDirty || assessmentDirty || studentDirty) || confirm("저장하지 않은 내용을 버릴까요?"))) onClose(); }
  const [sessionOpen, setSessionOpen] = useState(false);

  async function patch(payload: Record<string, unknown>) {
    setBusy(true);
    const response = await officeFetch("/api/admin/clients", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: client.id, ...payload }) });
    setBusy(false);
    if (!response.ok) { alert((await response.json().catch(() => ({}))).error || "저장하지 못했습니다."); return false; }
    return true;
  }

  async function save() { if (assessmentDirty || studentDirty) { alert("작성 중인 검사·인증 내용을 먼저 저장하거나 취소해 주세요."); return; } if (await patch({ name, contact, status, nextSessionAt, memo, complaint })) onSaved(); }

  async function addSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (assessmentDirty || studentDirty) { alert("작성 중인 검사·인증 내용을 먼저 저장하거나 취소해 주세요."); return; }
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (await patch({ session: data, complaint })) onSaved();
  }

  return <div className="adminModalBackdrop" onMouseDown={(e) => e.target === e.currentTarget && close()}><section className="adminModal clientModal"><button className="adminModalClose" onClick={close}>×</button><p className="sectionNumber">{client.clientCode}</p><h2>{client.name}</h2><div style={{display:"flex",gap:16,margin:"16px 0"}}><Link href={`/admin/calendar?client=${client.id}`}>상담 일정 ↗</Link><Link href={`/admin/finance?client=${client.id}`}>수납 내역 ↗</Link></div><div className="clientEditGrid"><label>이름<input value={name} onChange={(e) => setName(e.target.value)} /></label><label>연락처<input value={contact} onChange={(e) => setContact(e.target.value)} /></label><label>상태<select value={status} onChange={(e) => setStatus(e.target.value)}>{statuses.map((v) => <option key={v} value={v}>{v === "진행" ? "상담 중" : v}</option>)}</select></label><label>다음 상담 · 일정에서 관리<input readOnly type="datetime-local" value={nextSessionAt} onChange={(e) => setNextSessionAt(e.target.value)} /></label><label className="wide">내담자 메모<textarea rows={4} value={memo} onChange={(e) => setMemo(e.target.value)} /></label></div>
    <Room clientId={client.id} onDirty={setRoomDirty} />
    {client.sourceReason && <div className="sourceReason"><small>최초 신청 내용</small><p>{client.sourceReason}</p></div>}
    <label style={{display:"grid",gap:8,margin:"20px 0"}}>주요 호소문제 · 상담자 전용<textarea rows={3} maxLength={4000} value={complaint} onChange={e=>setComplaint(e.target.value)} placeholder="상담에서 확인한 주요 어려움을 정리해 주세요."/></label>
    <div className="sessionSection"><div className="sessionHeading"><h3>회기 기록 <span>{client.sessionCount}</span></h3><button onClick={() => setSessionOpen((v) => !v)}>+ 회기 기록</button></div>{sessionOpen && <form className="sessionForm" onSubmit={addSession}><label>회기<input name="sessionNo" type="number" min="1" defaultValue={client.sessionCount + 1} /></label><label>상담일<input name="date" type="date" defaultValue={new Date().toISOString().slice(0,10)} /></label><label className="wide">회기 요약<textarea name="summary" rows={5} required placeholder="주요 호소, 상담 내용, 관찰 등을 기록" /></label><label className="wide">다음 회기 계획<textarea name="nextPlan" rows={3} /></label><button className="workspacePrimary wide" disabled={busy}>{busy ? "저장 중…" : "회기 저장"}</button></form>}
      <div className="sessionList">{[...client.sessions].reverse().map((session) => <article key={session.id}><div><b>{session.sessionNo}회기</b><span>{session.date}</span></div><p>{session.summary || "요약 없음"}</p>{session.nextPlan && <small>다음 계획 · {session.nextPlan}</small>}</article>)}{client.sessions.length === 0 && <p className="sessionEmpty">아직 회기 기록이 없습니다.</p>}</div></div>
    <AssessmentRecords onRecordsChange={onAssessmentsChange} clientName={client.name} clientId={client.id} initial={client.assessments || []} onDirty={setAssessmentDirty} />
    <StudentVerification clientId={client.id} value={client.studentVerification} onSaved={onVerificationChange} onDirty={setStudentDirty} onBusy={setBusy} />
    <div className="adminModalActions"><button className="danger" onClick={close}>닫기</button><button className="save" onClick={save} disabled={busy || roomDirty}>{busy ? "저장 중…" : "변경사항 저장"}</button></div></section></div>;
}

function toLocalInput(value: string | null) { return value ? value.slice(0, 16) : ""; }
function formatDateTime(value: string | null) { if (!value) return "미정"; const date = new Date(value); return Number.isNaN(date.getTime()) ? value : date.toLocaleString("ko-KR", { month: "numeric", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit" }); }




