"use client";

import {useRouter} from 'next/navigation'
import {usePeople,PeopleSearch,displayPhone,hit,matches} from '../PeopleSearch'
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
  ledger?:{date:string;text:string}[];
  goal?:string;
  complaint?:string;
  memo: string | null;
  assessments: AssessmentRecord[];
  sessions: SessionRecord[];
  sessionCount: number;
  completed?:number; booked?:boolean; tests?:string[];
  sourceReason: string | null;
};

const statuses = ["진행", "휴식", "종결"];

type Context={detail?:string;member?:string;meta?:string;papers?:React.ReactNode;requests?:React.ReactNode;initialTab?:string;history?:{date:string;text:string}[]}
export default function Directory(ctx:Context) {
  const [unread, setUnread] = useState<string[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [auth, setAuth] = useState<"checking" | "ready" | "login">("checking");
  const router=useRouter()
  const {query,change,box}=usePeople(ctx.detail?'':'clients',auth==='ready')
  const [filter,setFilter]=useState('전체')
  const [selected, setSelected] = useState<Client | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const response = await officeFetch("/api/admin/clients"+(ctx.detail?"?client="+ctx.detail:""), { cache: "no-store" });
    if (response.status === 401) return setAuth("login");
    if (!response.ok) throw new Error("load failed");
    const list: Client[] = await response.json();
    setClients(list);
    const requested=ctx.detail;
    if (requested) setSelected(list.find((c) => c.id === requested) || null);
    setAuth("ready");
  }, [ctx.detail]);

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

  const filtered=clients.filter(c=>(filter==='전체'||filter===c.status)&&matches(query,c.clientCode,c.name,c.contact,c.service))
  if (auth === "checking") return <main className="adminShell adminDesign"><OfficeLoading /></main>;
  if (auth === "login") return <main className="adminShell adminDesign"><section className="adminLogin"><Link href="/admin" className="adminBrand">AUDE</Link><h1>로그인이 필요합니다.</h1><p>관리자 페이지에서 로그인한 뒤 이용해 주세요.</p><Link href="/admin" className="adminBack">← 관리자 로그인</Link></section></main>;

  if(ctx.detail)return selected?<ClientModal ctx={ctx} key={selected.id} onVerificationChange={v=>{setClients(cs=>cs.map(c=>c.id===selected.id?{...c,studentVerification:v}:c));setSelected(c=>c?{...c,studentVerification:v}:c);}} client={selected} busy={busy} setBusy={setBusy} onClose={() => router.push("/admin/clients")} onAssessmentsChange={records=>{setClients(cs=>cs.map(c=>c.id===selected.id?{...c,assessments:records}:c));setSelected(c=>c?{...c,assessments:records}:c);}} onSaved={async () => { location.reload(); }} />:<main className="casePage">기록을 찾을 수 없습니다. <a href="/admin/clients">목록 보기</a></main>
  return (
    <main className="casePage">
      <section>
        <header><h1>내담자 관리 <small className="peopleCount" aria-live="polite">{filtered.length}명</small></h1>
        <div className="peopleTools"><select aria-label="상담 상태" value={filter} onChange={e=>setFilter(e.target.value)}>{['전체',...statuses].map(v=><option value={v} key={v}>{v==='진행'?'상담 중':v}</option>)}</select><PeopleSearch query={query} change={change}/></div></header>
        <div className="clientTable">
          {filtered.length === 0 && <div className="adminEmpty">{query||filter!=="전체"?"검색 결과 없음":"등록된 내담자가 없습니다."}</div>}
          <div ref={box}>{filtered.map((client) => (
            <button className="caseEntry" key={client.id} onClick={() => router.push("/admin/clients?client="+client.id)}>
              <span className="caseWho"><strong>{hit(client.name,query)}</strong><small>{hit(client.clientCode,query)}</small>
                {client.studentVerification&&<em className="studentBadge">{client.studentVerification.kind}</em>}
                {unread.includes(client.id)&&<small className="roomUnread">새 메시지</small>}
              </span>
              <span className="casePhone">{hit(displayPhone(client.contact),query)}</span>
              <CaseTags client={client}/>
              {client.nextSessionAt&&<time dateTime={client.nextSessionAt}>{shortDate(client.nextSessionAt)}</time>}
            </button>
          ))}</div>
        </div>
      </section>

    </main>
  );
}
function ClientModal({ ctx,client, busy, setBusy, onClose, onSaved, onAssessmentsChange, onVerificationChange }: { ctx:Context;onVerificationChange:(v:Verification|null)=>void; client: Client; busy: boolean; setBusy: (v: boolean) => void; onClose: () => void; onSaved: () => void; onAssessmentsChange:(records:AssessmentRecord[])=>void }) {
  const [tab,show]=useState(ctx.initialTab==="papers"?"서류":"기본정보")
  const [goal,setGoal]=useState(client.goal||"")
  const [drawer,open]=useState(false)
  const [sessionDirty,mark]=useState(false)
  const [name, setName] = useState(client.name);
  const [contact, setContact] = useState(client.contact || "");
  const [status, setStatus] = useState(client.status);
  
  const [complaint,setComplaint]=useState(client.complaint||"");
  const [memo, setMemo] = useState(client.memo || "");
  const [roomDirty, setRoomDirty] = useState(false);
  const [assessmentDirty, setAssessmentDirty] = useState(false);
  const [studentDirty, setStudentDirty] = useState(false);
  function close() { if (!busy && (!(dirty) || confirm("저장하지 않은 내용을 버릴까요?"))) onClose(); }
  const [sessionOpen, setSessionOpen] = useState(false);

  const dirty=roomDirty||assessmentDirty||studentDirty||sessionDirty||name!==client.name||contact!==(client.contact||"")||status!==client.status||memo!==(client.memo||"")||goal!==(client.goal||"")||complaint!==(client.complaint||"")
  const timeline=[...(ctx.history||[]),...(client.ledger||[]),...client.sessions.map(v=>({date:v.date,text:v.sessionNo+"회기 · "+v.summary}))].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))
  async function patch(payload: Record<string, unknown>) {
    setBusy(true);
    const response = await officeFetch("/api/admin/clients", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: client.id, ...payload }) });
    setBusy(false);
    if (!response.ok) { alert((await response.json().catch(() => ({}))).error || "저장하지 못했습니다."); return false; }
    return true;
  }

  async function save() { if(sessionDirty){alert("회기 기록을 먼저 저장해 주세요.");return} if (assessmentDirty || studentDirty) { alert("작성 중인 검사·인증 내용을 먼저 저장하거나 취소해 주세요."); return; } if (await patch({ name, contact, status, memo, complaint,goal })) onSaved(); }

  async function addSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (assessmentDirty || studentDirty) { alert("작성 중인 검사·인증 내용을 먼저 저장하거나 취소해 주세요."); return; }
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (await patch({ session: data, complaint,goal,name,contact,status,memo })) onSaved();
  }

  return <main className="casePage caseDetail" data-office-dirty={dirty} data-office-busy={busy}>
    <button className="return" onClick={close}>‹ 내담자 목록</button>
    <header><div><h1>{client.name} <em>{client.status==="진행"?"상담 중":client.status}</em></h1><small>{ctx.meta||client.clientCode} · {client.sessionCount}회기</small></div>
    <div className="caseActions" onClick={e=>{if(dirty&&(e.target as HTMLElement).closest("a")&&!confirm("저장하지 않은 내용을 버리고 이동할까요?"))e.preventDefault()}}><a href={'/admin/finance?client='+client.id}>수납 내역</a><a href={'/admin/calendar?client='+client.id+'&new='+new Date(Date.now()+32400000).toISOString().slice(0,10)}>일정 등록</a>
    {ctx.member&&<button className="sendDocs" onClick={()=>dirty?alert("작성 중인 내용을 먼저 저장해 주세요."):open(true)}>서류 발송</button>}</div></header>
    <nav>{['기본정보','상담기록','심리검사','서류','내역','1:1 메시지'].map(t=><button key={t} aria-pressed={t===tab} onClick={()=>{if(!roomDirty||t===tab)show(t);else alert("메시지를 전송하거나 입력 내용을 지워 주세요.")}}>{t}</button>)}</nav>
    <div className="caseSheet">
    <div hidden={tab!=="기본정보"}><div className="clientEditGrid"><label>이름<input value={name} onChange={(e) => setName(e.target.value)} /></label><label>연락처<input value={contact} onChange={(e) => setContact(e.target.value)} /></label><label>상태<select value={status} onChange={(e) => setStatus(e.target.value)}>{statuses.map((v) => <option key={v} value={v}>{v === "진행" ? "상담 중" : v}</option>)}</select></label><label>다음 상담<input readOnly value={formatDateTime(client.nextSessionAt)} /></label><label className="wide">상담 목표<textarea value={goal} maxLength={2000} onChange={e=>setGoal(e.target.value)}/></label><label className="wide">고정 메모<textarea rows={4} value={memo} onChange={(e) => setMemo(e.target.value)} /></label></div>
    {client.sourceReason && <div className="sourceReason"><small>최초 신청 내용</small><p>{client.sourceReason}</p></div>}
    <label style={{display:"grid",gap:8,margin:"20px 0"}}>주요 호소문제<textarea rows={3} maxLength={4000} value={complaint} onChange={e=>setComplaint(e.target.value)}/></label>
    <button className="sendDocs" disabled={busy} onClick={save}>저장</button>
    <StudentVerification clientId={client.id} value={client.studentVerification} onSaved={onVerificationChange} onDirty={setStudentDirty} onBusy={setBusy} /></div>
    <div hidden={tab!=="상담기록"}><div className="sessionSection"><div className="sessionHeading"><h3>회기 기록 <span>{client.sessionCount}</span></h3><button onClick={()=>{if(!sessionDirty||confirm("작성 중인 회기 기록을 지울까요?")){mark(false);setSessionOpen(!sessionOpen)}}}>+ 회기 기록</button></div>{sessionOpen && <form onChange={()=>mark(true)} className="sessionForm" onSubmit={addSession}><label>회기<input name="sessionNo" type="number" min="1" defaultValue={client.sessionCount + 1} /></label><label>상담일<input name="date" type="date" defaultValue={new Date().toISOString().slice(0,10)} /></label><label className="wide">회기 요약<textarea name="summary" rows={5} required placeholder="주요 호소, 상담 내용, 관찰 등을 기록" /></label><label className="wide">다음 회기 계획<textarea name="nextPlan" rows={3} /></label><button className="workspacePrimary wide" disabled={busy}>{busy ? "저장 중…" : "회기 저장"}</button></form>}
      <div className="sessionList">{[...client.sessions].reverse().map((session) => <article key={session.id}><div><b>{session.sessionNo}회기</b><span>{session.date}</span></div><p>{session.summary || "요약 없음"}</p>{session.nextPlan && <small>다음 계획 · {session.nextPlan}</small>}</article>)}{client.sessions.length === 0 && <p className="sessionEmpty">기록 없음</p>}</div></div>
    </div><div hidden={tab!=="심리검사"}><AssessmentRecords onRecordsChange={onAssessmentsChange} clientName={client.name} clientId={client.id} initial={client.assessments || []} onDirty={setAssessmentDirty} />
    </div>
    <div hidden={tab!=="서류"} onSubmitCapture={e=>{if(dirty){e.preventDefault();alert("작성 중인 내용을 먼저 저장해 주세요.")}}}>{ctx.member?<>{!drawer&&ctx.papers}{ctx.requests}</>:<p>이전 비회원 기록입니다. <a href="/admin/members">회원 관리</a>에서 본인의 신청 내역을 확인하고 기존 내담자 기록을 연결해 주세요.</p>}</div>
    {tab==="내역"&&<div>{timeline.length===0&&<p>아직 내역이 없습니다.</p>}{timeline.map((v,i)=><div className="caseEvent" key={i}><time>{v.date.length===10?v.date:formatDateTime(v.date)}</time><span>{v.text}</span></div>)}</div>}
    {tab==="1:1 메시지"&&<Room clientId={ctx.member||client.id} memberId={ctx.member} onDirty={setRoomDirty}/>}
    </div>
    {drawer&&<dialog ref={el=>{if(el&&!el.open){el.showModal();el.querySelector('details')?.setAttribute('open','')}}} className="caseDrawer" onClose={()=>open(false)} aria-label="서류 발송"><div className="caseTools"><strong>{client.name} 님에게 서류 발송</strong><button onClick={()=>open(false)}>닫기</button></div>{ctx.papers}</dialog>}
  </main>
}

function toLocalInput(value: string | null) { return value ? value.slice(0, 16) : ""; }
function formatDateTime(value: string | null) { if (!value) return "미정"; const date = new Date(value); return Number.isNaN(date.getTime()) ? value : date.toLocaleString("ko-KR", { timeZone:"Asia/Seoul",month: "numeric", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit" }); }





function CaseTags({client:c}:{client:Client}){
 const service=c.service||''
 const assessment=/검사/.test(service)&&!service.includes('개인상담')
 const names=new Set(c.tests||[])
 const requested=service.split(/\s*·\s*/).slice(1).find(v=>v&&!/[0-9](원|분)|상의|결정/.test(v))
 if(assessment&&requested)names.add(requested)
 if(assessment&&!names.size)names.add(service.includes('패키지')?'MMPI-2 + TCI + SCT':service.includes('맞춤')?'맞춤형 검사':'심리검사')
 const count=c.completed??c.sessionCount
 const active=c.status==='진행'
 return <span className="caseTags">
 {(!assessment||count>0||c.booked)&&<span>{count?'개인상담 · '+count+'회기':!active?'개인상담':c.booked?'첫 상담 예정':'상담 대기'}</span>}
 {Array.from(names).map(name=><span key={name} className="caseTest">{name}</span>)}
 {!active&&<span className="caseState">{c.status}</span>}
 </span>
}
function shortDate(value:string){
 const date=new Date(value)
 if(!Number.isFinite(date.getTime()))return value
 const parts=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date)
 const v=(key:string)=>parts.find(x=>x.type===key)?.value
 return v('month')+'.'+v('day')+' ('+v('weekday')+') '+v('hour')+':'+v('minute')
}
