"use client";
import QuickText from "../QuickText"
import {seoulDate} from "../../lib/operations-model"
import OfficeSegments from '../OfficeSegments'
import ScrollList from '../ScrollList'

import {memo as memoize,createContext,useContext,useRef} from 'react'
import {Maximize2,Minimize2,Plus,X} from 'lucide-react'
const labels=['기본정보','신청서','상담기록','심리검사','수납 내역']
const detailTabs=labels
import './case-actions.css'
import CasePapers from './CasePapers'
const Drawer=createContext<null|((status?:string)=>void)>(null)
import {useRouter} from 'next/navigation'
import {usePeople,PeopleSearch,displayPhone,hit,matches} from '../PeopleSearch'
import OfficeLoading from "../loading";
import { officeFetch, officeRevision } from "../officeData";

import Link from "next/link";
import type {AssessmentRecord} from "../AssessmentRecords";
import dynamic from "next/dynamic";
const AssessmentRecords=dynamic(()=>import("../AssessmentRecords"))
const ExamTab=memoize(AssessmentRecords)
const PapersTab=memoize(CasePapers)
const TextPanel=memoize(QuickText)
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

type SessionRecord = { id: string; date: string; sessionNo: number; summary: string; nextPlan: string };
type HistoryData={
 profile?:{age?:number;gender?:string;region?:string;joined?:string;code?:string;requested?:string;signed?:string}
 applied?:string;registered?:string;reserved?:string;recent?:{date:string;no?:number}[];sent?:string;interpreted?:string
}
function stamp(value?:string,full=false){
 if(!value)return ''
 const d=new Date(value)
 if(!Number.isFinite(d.getTime()))return ''
 return new Date(d.getTime()+32400000).toISOString().slice(full?0:5,10).replaceAll('-','.')
}
function progress(c:Client){
 const h=c.history||{},m=h.profile
 const active=!['휴식','종결'].includes(c.status)
 const exam=c.serviceTypes?.includes('심리검사')&&!c.serviceTypes.includes('개인상담')
 const steps:{label:string;date?:string}[]=[]
 const add=(label:string,date?:string)=>steps.push({label,date})
 const recent=h.recent||[]
 const due=c.balance==='미수납'||c.balance==='일부 수납'||c.balance==='내역 보기'
 const waiting=m?.requested&&!m.signed
 let action='',tab=0
 if(!exam&&recent.length){
   recent.forEach((r,i)=>add((r.no||((c.completed||recent.length)-recent.length+i+1))+'회기',r.date))
 }else{
   add(h.applied?'신청':'등록',h.applied||h.registered)
   if(!exam&&m?.requested)add('동의 요청',m.requested)
   if(!exam&&m?.signed)add('서명 완료',m.signed)
   steps.sort((a,b)=>Date.parse(a.date!)-Date.parse(b.date!))
 }
 if(exam){
   if(h.sent)add('검사 발송',h.sent)
   if(c.examDate)add('해석 예정',c.examDate)
   else if(c.examStage==='해석 완료'||(!c.examStage&&h.interpreted))add('해석 완료',h.interpreted)
   else add(c.examStage||'검사 대기')
 }else{
   if(h.reserved)add((c.nextNo||((c.completed||0)+1))+'회기 예정',h.reserved)
   if(waiting)add('서명 대기')
   else if(active&&!h.reserved){
     if(!recent.length&&m&&!m.requested)add('동의 필요')
     else add(recent.length?'다음 일정':'일정 미정')
   }
 }
 if(!active)add(c.status)
 else if(!exam&&m&&!m.signed){action=waiting?'다시 알림':'동의서 요청';tab=-1}
 else if(due){action='수납 확인';tab=4}
 else if(exam&&steps.at(-1)?.label!=='해석 완료'){action='검사 관리';tab=3}
 else if(!exam&&!h.reserved){action='일정 조율';tab=5}
 return {steps:steps.slice(-5),action,tab,due}
}

type Client = {
  milestones?:{label:string;date:string;note?:string}[]
  formsUnavailable?:boolean
  history?:HistoryData;
  id: string;
  balance?:string; charges?: {id:string;title:string;date?:string;status:string;net:number;due:number;payments:{date:string;method:string;direction:string;amount:number}[]}[];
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
  nextNo?:number; lastDate?:string;examStage?:string;examDate?:string;completed?:number; booked?:boolean; tests?:string[];
  sourceReason: string | null;
  serviceTypes?: string[];
};

const statuses = ["진행", "휴식", "종결"];

type Context={filesAction?:()=>Promise<React.ReactNode>;signature?:string;documentsAction?:()=>Promise<React.ReactNode>;papersAction?:()=>Promise<React.ReactNode>;openAction?:(id:string,tab:string)=>Promise<React.ReactNode>;detail?:string;member?:string;meta?:(string|null)[];papers?:React.ReactNode;requests?:React.ReactNode;initialTab?:string;history?:{date:string;text:string}[]}
export default function Directory(ctx:Context) {
  const [clients, setClients] = useState<Client[]>([]);
  const [auth, setAuth] = useState<"checking" | "ready" | "login">("checking");
  const router=useRouter()
  const dismiss=useContext(Drawer)
  const panel=useRef<HTMLDialogElement>(null)
  const serial=useRef(0)
  const listed=useRef({revision:-1,time:0})
  const loadId=useRef(0)
  const [content,render]=useState<React.ReactNode>(null)
  const [wide,expand]=useState(false)
  async function open(client:Client,index:number){
    const tab=index===-1?"papers":labels[index]
    if(!ctx.openAction)return router.push('/admin/clients?client='+client.id+'&tab='+encodeURIComponent(tab))
    void officeFetch('/api/admin/clients?client='+client.id).catch(()=>{})
    const token=++serial.current
    expand(false)
    panel.current?.querySelector(".drawerScroll")?.scrollTo(0,0)
    render(<p role="status">불러오는 중…</p>)
    panel.current?.showModal()
    try{
      const node=await ctx.openAction(client.id,tab)
      if(token===serial.current)render(node)
    }catch{
      if(token===serial.current)render(<button onClick={()=>open(client,index)}>불러오기 실패 · 다시 시도</button>)
    }
  }
  function hide(next?:string){
    if(next)setFilter(next)
    serial.current++
    panel.current?.close()
    render(null)
    // Writes (including other office tabs) invalidate the current timeline.
    if(next||panel.current?.querySelector(".consentDialog[data-viewed=true]")||listed.current.revision!==officeRevision()||Date.now()-listed.current.time>=15000)
      void load().catch(()=>setAuth('login'))
  }
  function requestClose(){
    const el=panel.current
    if(el?.querySelector('[data-office-busy=true]'))return
    if(!el?.querySelector('[data-office-dirty=true]')||confirm('저장하지 않은 내용을 버릴까요?'))hide()
  }
  const {query,change,box}=usePeople(ctx.detail?'':'clients',auth==='ready')
  const [filter,setFilter]=useState('진행')
  const [serviceFilter,setServiceFilter]=useState('전체')
  const [selected, setSelected] = useState<Client | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const ticket=++loadId.current
    const snapshot={revision:officeRevision(),time:Date.now()}
    const response = await officeFetch("/api/admin/clients"+(ctx.detail?"?client="+ctx.detail:"?view=timeline"), { cache: "no-store" });
    if (response.status === 401) return setAuth("login");
    if (!response.ok) throw new Error("load failed");
    const list: Client[] = await response.json();
    if(ticket!==loadId.current)return
    listed.current=snapshot
    setClients(list);
    const requested=ctx.detail;
    if (requested) setSelected(list.find((c) => c.id === requested) || null);
    setAuth("ready");
  }, [ctx.detail]);

  useEffect(() => { load().catch(() => setAuth("login")); }, [load]);

  const buckets=useMemo(()=>{
    const groups=new Map<string,Client[]>()
    for(const c of clients){
      if(serviceFilter!=='전체'&&!c.serviceTypes?.includes(serviceFilter))continue
      if(!matches(query,c.clientCode,c.name,c.contact,c.service,c.history?.profile?.code))continue
      const key=statuses.includes(c.status)?c.status:'진행'
      const group=groups.get(key)
      if(group)group.push(c)
      else groups.set(key,[c])
    }
    return groups
  },[clients,serviceFilter,query])
  const filtered=buckets.get(filter)||[]
  if (auth === "checking") return <main className="adminShell adminDesign"><OfficeLoading /></main>;
  if (auth === "login") return <main className="adminShell adminDesign"><section className="adminLogin"><Link href="/admin" className="adminBrand">AUDE</Link><h1>로그인이 필요합니다.</h1><p>관리자 페이지에서 로그인한 뒤 이용해 주세요.</p><Link href="/admin" className="adminBack">← 관리자 로그인</Link></section></main>;

  if(ctx.detail)return selected?<ClientModal ctx={ctx} key={selected.id} client={selected} busy={busy} setBusy={setBusy} onClose={dismiss?()=>dismiss():(()=>router.push("/admin/clients"))} onAssessmentsChange={records=>{setClients(cs=>cs.map(c=>c.id===selected.id?{...c,assessments:records}:c));setSelected(c=>c?{...c,assessments:records}:c);}} onSaved={async (saved) => {
    if(saved){
      const apply=(c:Client)=>{
        const sessions=c.sessions.some(r=>r.id===saved.id)?c.sessions.map(r=>r.id===saved.id?saved:r):[...c.sessions,saved]
        return {...c,sessions,sessionCount:sessions.length}
      }
      setSelected(c=>c?apply(c):c)
    }
    await load()
  }} />:<main className="casePage">기록을 찾을 수 없습니다. <a href="/admin/clients">목록 보기</a></main>
  return (
    <main className="casePage">
      <section>
        <header><h1>내담자 관리 <small className="peopleCount" aria-live="polite">{filtered.length}명</small></h1>
        <div className="peopleTools"><PeopleSearch query={query} change={change}/></div></header>
        <div className="caseFilterRow"><OfficeSegments className="caseFilters" aria-label="상담 상태">{statuses.map(v=><button type="button" key={v} aria-pressed={filter===v} onClick={()=>setFilter(v)}>{v==='진행'?'진행 중':v} <span>{buckets.get(v)?.length||0}</span></button>)}</OfficeSegments>
        <div className="servicePills" role="group" aria-label="서비스 유형">{['전체','개인상담','심리검사'].map(v=><button key={v} type="button" aria-pressed={serviceFilter===v} onClick={()=>setServiceFilter(v)}>{v}</button>)}</div></div>
        <div className="clientTable">
          {filtered.length === 0 && <div className="adminEmpty">{query||filter!=="전체"||serviceFilter!=="전체"?"검색 결과 없음":"등록된 내담자가 없습니다."}</div>}
          <ScrollList box={box}>{filtered.map(client=>{
            const {steps,action,tab,due}=progress(client)
            const m=client.history?.profile
            const demographics=[m?.gender,m?.age!=null?'만 '+m.age+'세':''].filter(Boolean).join(' · ')
            return <div className="journey" key={client.id}>
              <button className="journeyMain" type="button" onClick={()=>open(client,0)}>
                <span className="journeyWho">
                  <strong>{hit(client.name,query)}</strong>
                  <span>{displayPhone(client.contact)||'—'}</span>
                  <span className="caseServiceTags">{client.serviceTypes?.map(t=><span key={t} data-service={t}>{t}</span>)}</span>
                </span>
                <span className="journeyBio">
                  <b>{hit(m?.code||client.clientCode,query)}</b>
                  {m?.joined&&<span>가입 {stamp(m.joined,true)}</span>}
                  <span>{demographics||'—'}</span><span>{m?.region||'—'}</span>
                </span>
                <span className="journeyTrack" aria-label="진행 내역">
                  {steps.map((step,i)=><span className="journeyPoint" key={i} aria-current={i===steps.length-1?'step':undefined}>
                    <span><b>{step.label}</b><small title={stamp(step.date,true)}>{stamp(step.date)}</small></span>
                  </span>)}
                </span>
              </button>
              <div className="journeyTasks">
                {action&&<button onClick={()=>open(client,tab)}>{action}</button>}
                {due&&tab!==4&&<button onClick={()=>open(client,4)}>수납 확인</button>}
                {client.serviceTypes?.length===2&&client.examStage&&<button onClick={()=>open(client,3)}>{client.examStage}</button>}
              </div>
            </div>
          })}</ScrollList>
          <dialog ref={panel} aria-label="내담자 상세" className="caseDrawer" data-wide={wide}
            onCancel={e=>{e.preventDefault();requestClose()}}
            onClick={e=>{if(e.target===e.currentTarget&&e.clientX<e.currentTarget.getBoundingClientRect().left)requestClose()}}>
            <div className="drawerTools">
              <button aria-label={wide?'축소':'전체화면'} onClick={()=>expand(!wide)}>{wide?<Minimize2 size={18}/>:<Maximize2 size={18}/>}</button>
              <button aria-label="닫기" onClick={requestClose}><X size={21}/></button>
            </div>
            <div className="drawerScroll"><Drawer.Provider value={hide}>{content}</Drawer.Provider></div>
          </dialog>
        </div>
      </section>

    </main>
  );
}
function CaseHistory({client,signature}:{client:Client;signature?:string}){
  const rail=useRef<HTMLDivElement>(null)
  const drag=useRef<{id:number;x:number;left:number}|null>(null)
  const [overflow,setOverflow]=useState(false)
  const [selected,select]=useState<number|null>(null)
  const steps=[...(client.milestones||[])]
  if(['휴식','종결'].includes(client.status))steps.push({label:client.status,date:''})
  else if(signature==='서명 대기')steps.push({label:'서명 대기',date:''})
  useEffect(()=>{
    const el=rail.current
    if(!el)return
    let pinned=true
    function measure(){
      if(!el||!el.clientWidth)return
      setOverflow(el.scrollWidth>el.clientWidth+1)
      if(pinned)el.scrollLeft=el.scrollWidth
    }
    const onScroll=()=>{pinned=el.scrollWidth-el.clientWidth-el.scrollLeft<3}
    measure()
    const observer=new ResizeObserver(measure)
    observer.observe(el)
    el.addEventListener('scroll',onScroll)
    return ()=>{observer.disconnect();el.removeEventListener('scroll',onScroll)}
  },[client.id,steps.length])
  if(!steps.length)return null
  const active=selected===null?undefined:steps[selected]
  return <section className="caseHistory">
    <div className="historyTitle"><strong>상담 진행 현황</strong></div>
    {client.formsUnavailable&&<small>동의서 이력을 불러오지 못했습니다.</small>}
    <div ref={rail} className="historyRail" role="region" aria-label="전체 진행 이력" tabIndex={overflow?0:-1} data-overflow={overflow}
      onPointerDown={e=>{
        if(!overflow||e.pointerType==='touch'||e.button!==0)return
        const el=e.currentTarget
        drag.current={id:e.pointerId,x:e.clientX,left:el.scrollLeft}
      }}
      onPointerUp={()=>{drag.current=null}}
      onPointerCancel={()=>{drag.current=null}}
      onPointerLeave={()=>{const start=drag.current;if(start&&!rail.current?.hasPointerCapture(start.id))drag.current=null}}
      onPointerMove={e=>{
        const start=drag.current
        if(start&&start.id===e.pointerId&&Math.abs(start.x-e.clientX)>4){
          e.currentTarget.setPointerCapture(e.pointerId)
          e.currentTarget.dataset.dragging='true'
          e.currentTarget.scrollLeft=start.left+start.x-e.clientX
        }
      }}
      onLostPointerCapture={e=>{drag.current=null;e.currentTarget.dataset.dragging='false'}}
      onKeyDown={e=>{
        const el=e.currentTarget
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
        e.preventDefault()
        el.scrollLeft=e.key==='Home'?0:e.key==='End'?el.scrollWidth:el.scrollLeft+(e.key==='ArrowRight'?104:-104)
      }}>
      <div className="journeyTrack" role="list">
        {steps.map((step,i)=>{
          const missed=step.label==='취소'||step.label==='노쇼'
          return <span role="listitem" className="journeyPoint" data-missed={missed} key={i} aria-current={i===steps.length-1&&!missed?'step':undefined}>
            <span style={{textAlign:'center'}}><b>{step.label}</b><small>{stamp(step.date,true)}</small></span>
            {missed&&<button type="button" aria-label={step.label+' '+stamp(step.date,true)+' 상세'} aria-expanded={selected===i}
              onMouseEnter={()=>select(i)} onMouseLeave={()=>select(null)}
              onClick={()=>select(i)} onFocus={()=>select(i)} onBlur={()=>select(null)}
              onKeyDown={e=>{if(e.key==='Escape')select(null)}}/>}
          </span>
        })}
      </div>
    </div>
    {active&&<div className="historyNote">{stamp(active.date,true)} · {active.label} {active.note}</div>}
  </section>
}

function ClientModal({ ctx,client, busy, setBusy, onClose, onSaved, onAssessmentsChange }: { ctx:Context; client: Client; busy: boolean; setBusy: (v: boolean) => void; onClose: () => void; onSaved: (session?:SessionRecord) => Promise<void>; onAssessmentsChange:(records:AssessmentRecord[])=>void }) {
  const inDrawer=useContext(Drawer)
  const [tab,setTab]=useState(ctx.initialTab==="assessment"?"심리검사":detailTabs.find(t=>t===ctx.initialTab)||"기본정보")
  const [visited,setVisited]=useState(()=>new Set([tab]))
  function show(next:string){
    if(next===tab)return
    setVisited(prev=>prev.has(next)?prev:new Set([...prev,next]))
    setTab(next)
  }
  const consent=useRef<HTMLDialogElement>(null)
  const [opened,toggle]=useState(false)
  const [files,setFiles]=useState(ctx.initialTab==='files')
  const [consentViewed,setConsentViewed]=useState(false)
  function showConsent(){setConsentViewed(true);toggle(true);consent.current?.showModal()}
  useEffect(()=>{if(ctx.initialTab==='papers')showConsent()},[ctx.initialTab])
  const [goal,setGoal]=useState(client.goal||"")
  const [sessionDirty,mark]=useState(false)
  const [name, setName] = useState(client.name);
  const [contact, setContact] = useState(client.contact || "");
  const status=client.status;
  
  const [complaint,setComplaint]=useState(client.complaint||"");
  const [memo] = useState(client.memo || "");
  const [assessmentDirty, setAssessmentDirty] = useState(false);
  function close() { if (!busy && (!(dirty) || confirm("저장하지 않은 내용을 버릴까요?"))) onClose(); }
  const dirty=assessmentDirty||sessionDirty||name!==client.name||contact!==(client.contact||"")||status!==client.status||memo!==(client.memo||"")||goal!==(client.goal||"")||complaint!==(client.complaint||"")
  const patch=useCallback(async (payload: Record<string, unknown>) => {
    setBusy(true);
    const response = await officeFetch("/api/admin/clients", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: client.id, ...payload }) }).catch(()=>null);
    setBusy(false);
    if(!response){alert("연결을 확인하고 다시 시도해 주세요.");return false}
    if (!response.ok) { alert((await response.json().catch(() => ({}))).error || "저장하지 못했습니다."); return false; }
    return await response.json().catch(()=>({ok:true})) as {ok:true;session?:SessionRecord};
  },[client.id,setBusy])

  async function transition(next:string){
    if(busy)return
    if(dirty){alert('작성 중인 내용을 먼저 저장하거나 취소해 주세요.');return}
    const verb=next==='진행'?'재개':next==='휴식'?'휴식으로 변경':'종결'
    if(!confirm(client.name+'님의 상담을 '+verb+'하시겠어요?'+(next==='진행'?'':'\n기록은 보존되고 기존 예약은 자동 취소되지 않습니다.')))return
    if(await patch({status:next})){
      if(inDrawer)inDrawer(next)
      else onSaved()
    }
  }
  async function save() { if(sessionDirty){alert("회기 기록을 먼저 저장해 주세요.");return} if (assessmentDirty) { alert("작성 중인 검사 내용을 먼저 저장하거나 취소해 주세요."); return; } if (await patch({ name, contact, status, memo, complaint,goal })) onSaved(); }

  return <main className="casePage caseDetail" data-office-dirty={dirty} data-office-busy={busy}>
    {!inDrawer&&<button className="return" onClick={close}>‹ 내담자 목록</button>}
    <header><div><h1>{client.name} <em>{client.status==="진행"?"상담 중":client.status}</em>
    {ctx.signature&&<button type="button" className="consentChip" data-state={ctx.signature} aria-haspopup="dialog" onClick={showConsent}>상담 동의 {ctx.signature==='서명 완료'?'완료':ctx.signature==='서명 대기'?'대기':'미요청'} <span aria-hidden="true">›</span></button>}</h1></div></header>
    {ctx.documentsAction&&<dialog className="consentDialog" data-viewed={consentViewed} aria-label="개인심리상담 동의서" ref={consent} onCancel={e=>{e.stopPropagation()}} onClose={()=>toggle(false)}>
     <div className="consentTitle"><strong>개인심리상담 동의서</strong><button type="button" aria-label="동의서 닫기" onClick={()=>consent.current?.close()}><X size={20}/></button></div>
     {opened&&<CasePapers active loadAction={ctx.documentsAction}/>}
    </dialog>}
    <OfficeSegments className="caseSegments" aria-label="내담자 상세 메뉴">{detailTabs.map(t=><button key={t} aria-pressed={t===tab} onClick={()=>show(t)}>{t}</button>)}</OfficeSegments>
    <div className="caseSheet">
    <div hidden={tab!=="기본정보"}>{visited.has("기본정보")&&<>
    <div className="clientEditGrid"><label>이름<input value={name} onChange={(e) => setName(e.target.value)} /></label><label>연락처<input value={contact} onChange={(e) => setContact(e.target.value)} /></label><label>다음 상담<input readOnly value={formatDateTime(client.nextSessionAt)} /></label>{["내담자 번호","성별","나이","거주지","진행 회기"].map((label,i)=><label key={label}>{label}<input readOnly value={i===4?client.sessionCount+"회기":ctx.meta?.[i]||(i===0?client.clientCode:"—")}/></label>)}</div>
    <HistoryPanel client={client} signature={ctx.signature}/>
    <div className="caseActions">{statuses.filter(v=>v!==status).map(v=><button key={v} data-state={v} disabled={busy} onClick={()=>transition(v)}>{v==='진행'?'상담 재개':v}</button>)}<button className="caseSave" disabled={busy} onClick={save}>변경사항 저장</button></div>
    <TextPanel expandable key={client.id} name={client.name} phone={client.contact}/>
    {ctx.initialTab==='files'&&ctx.filesAction&&<details className="caseShared" open={files} onToggle={e=>setFiles(e.currentTarget.open)}><summary>공유 파일</summary><CasePapers active={files} loadAction={ctx.filesAction}/></details>}
    </>}</div>
    <div hidden={tab!=="신청서"}>{ctx.papersAction?<PapersTab active={tab==="신청서"} loadAction={ctx.papersAction}/>:<p>연결된 회원 신청서가 없습니다.</p>}</div>

    <div hidden={tab!=="수납 내역"}>
      {visited.has("수납 내역")&&<Payments charges={client.charges}/>}
    </div>
    <div hidden={tab!=="상담기록"}>{visited.has("상담기록")&&<><div className="caseRecordFields">
      <label>상담 목표<textarea rows={2} value={goal} maxLength={2000} onChange={e=>setGoal(e.target.value)}/></label>
      <label>주요 호소문제<textarea rows={3} maxLength={4000} value={complaint} onChange={e=>setComplaint(e.target.value)}/></label>
    </div>
    <div className="caseActions recordSave"><button className="caseSave" disabled={busy} onClick={save}>변경사항 저장</button></div>
    <SessionList sessions={client.sessions} busy={busy} sessionDirty={sessionDirty} assessmentDirty={assessmentDirty} mark={mark} patch={patch} onSaved={onSaved}/>
    </>}
    </div>
    <div hidden={tab!=="심리검사"}>{visited.has("심리검사")&&<ExamTab tabVisible={tab==="심리검사"} onRecordsChange={onAssessmentsChange} clientName={client.name} clientId={client.id} initial={client.assessments || []} onDirty={setAssessmentDirty} />}
    </div>
    </div>
  </main>
}

function formatDateTime(value: string | null) { if (!value) return "미정"; const date = new Date(value); return Number.isNaN(date.getTime()) ? value : date.toLocaleString("ko-KR", { timeZone:"Asia/Seoul",month: "numeric", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit" }); }



const HistoryPanel=memoize(CaseHistory)
const Payments=memoize(function Payments({charges}:{charges:Client['charges']}){
  return <>
      <h3>실수납 {((charges||[]).reduce((sum,c)=>sum+c.net,0)).toLocaleString()}원</h3>
      {!charges?.length&&<p>수납 내역이 없습니다.</p>}
      {charges?.map(c=><section key={c.id} style={{padding:"16px 0",borderBottom:"1px solid #e3e7ec"}}>
        <strong>{c.date} {c.title} · {c.status}</strong>
        {c.payments.map((p,i)=><p key={i}>{p.date} · {p.method} · {p.direction==="refund"?"환불":"수납"} {p.amount.toLocaleString()}원</p>)}
        {!!c.due&&<p>미수납 {c.due.toLocaleString()}원</p>}
      </section>)}
  </>
})

const SessionList=memoize(function SessionList({sessions,busy,sessionDirty,assessmentDirty,mark,patch,onSaved}:{
  sessions:SessionRecord[]
  busy:boolean
  sessionDirty:boolean
  assessmentDirty:boolean
  mark:(dirty:boolean)=>void
  patch:(payload:Record<string,unknown>)=>Promise<false|{ok:true;session?:SessionRecord}>
  onSaved:(session?:SessionRecord)=>Promise<void>
}){
  const [draftKey,resetDraft]=useState(0)
  const [editingSession,setEditingSession]=useState<string|null>(null)
  const [sessionNotice,setSessionNotice]=useState('')
  const records=useMemo(()=>[...sessions].sort((a,b)=>b.sessionNo-a.sessionNo||b.date.localeCompare(a.date)),[sessions])
  function openSession(id:string|null){
    if(busy||sessionDirty&&!confirm("작성 중인 회기 기록을 지울까요?"))return
    if(id==='new')resetDraft(k=>k+1)
    mark(false);setSessionNotice('');setEditingSession(id)
  }

  async function saveSession(event: FormEvent<HTMLFormElement>,original?:SessionRecord) {
    event.preventDefault();
    if(busy)return
    if (assessmentDirty) { alert("작성 중인 검사 내용을 먼저 저장하거나 취소해 주세요."); return; }
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const result=await patch({session:{...data,...(original?{id:original.id,previous:original}:{})}})
    if(!result)return
    mark(false);setEditingSession(null);setSessionNotice(original?"회기 기록을 수정했어요.":"회기 기록을 저장했어요.")
    try{await onSaved(result.session)}catch{setSessionNotice("저장했어요. 목록을 새로고침하면 최신 기록을 확인할 수 있어요.")}
  }
  function sessionForm(original?:SessionRecord){
    const next=Math.max(0,...records.map(r=>Number(r.sessionNo)||0))+1
    return <form key={original?.id??draftKey} onChange={()=>mark(true)} className="sessionForm" onSubmit={e=>void saveSession(e,original)}>
      <label>회기<input name="sessionNo" type="number" min="1" max="999" required defaultValue={original?.sessionNo??next}/></label>
      <label>상담일<input name="date" type="date" required defaultValue={original?.date||seoulDate()}/></label>
      <label className="wide">회기 요약<textarea name="summary" rows={5} required maxLength={8000} defaultValue={original?.summary||''} placeholder="주요 호소, 상담 내용, 관찰 등을 기록"/></label>
      <label className="wide">다음 회기 계획<textarea name="nextPlan" rows={3} maxLength={4000} defaultValue={original?.nextPlan||''}/></label>
      <div className="sessionControls wide"><button type="button" disabled={busy} onClick={()=>openSession(null)}>닫기</button><button type="submit" className="workspacePrimary" disabled={busy}>{busy?'저장 중…':original?'수정 저장':'회기 저장'}</button></div>
    </form>
  }

  return (
    <div className="sessionSection">
      <div className="sessionHeading"><h3>회기 기록 <span>{records.length}</span></h3><button type="button" className="newSessionToggle" aria-expanded={editingSession==='new'} disabled={busy} onClick={()=>openSession(editingSession==='new'?null:'new')}><Plus size={17} aria-hidden="true"/>{editingSession==='new'?'작성 닫기':'회기 기록'}</button></div>
      {sessionNotice&&<p className="sessionFeedback" role="status">{sessionNotice}</p>}
      <div className="caseFold" data-open={editingSession==='new'} inert={editingSession!=='new'}>
        <div>{draftKey>0&&sessionForm()}</div>
      </div>
      <div className="sessionList">{records.map(session=><article key={session.id}>
        <div className="sessionCardHeader"><b>{session.sessionNo}회기</b><span>{session.date}</span><button type="button" className="sessionEditButton" disabled={busy} onClick={()=>openSession(editingSession===session.id?null:session.id)}>{editingSession===session.id?'닫기':'수정'}</button></div>
        {editingSession===session.id?sessionForm(session):<><p>{session.summary||"요약 없음"}</p>{session.nextPlan&&<small>다음 계획 · {session.nextPlan}</small>}</>}
      </article>)}{!records.length&&<p className="sessionEmpty">기록 없음</p>}</div>
    </div>
  )
})
