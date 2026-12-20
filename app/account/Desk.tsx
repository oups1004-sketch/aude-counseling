import IntakeSummary from '../admin/IntakeSummary'
import type {Receipt} from '../forms/model'
import Preference from '../forms/Preference'
import {trustedOperation} from '../lib/operations'
import {chargeTotals,chargeStatus} from '../lib/operations-model'
import type {OperationRow} from '../lib/operations-model'
import Attachment from '../Attachment'
import {maskedContact} from "./contact";
import Panel from "../forms/Panel";
import {catalog} from "../forms/server";
import {linked} from "../forms/model";
import { randomUUID } from "node:crypto";
import { supabaseAdminRequest } from "../lib/supabase";
import { items,save,markReviewed } from "./desk-data";
import ServicePicker from "./ServicePicker";
import Room from "../room/Room";
import "./account.css";

type Entry={purge_at?:string;seen:boolean;id:string;kind:string;body:string;sender:string;sent_at:string;details:Record<string,string>};
const date=(s:string)=>new Date(s).toLocaleString("ko-KR",{timeZone:"Asia/Seoul",dateStyle:"medium",timeStyle:"short"});
export default async function Desk({section,intent,member,office=false,error,saved}:{
  section?:string;intent?:string;member:{linked_case?:string;id:string;name:string;phone:string;email?:string|null;delivery_email?:string|null;gender?:string;region?:string;birth_date?:string};office?:boolean;error?:string;saved?:string
}) {
  const id=member.id;
  const forms=office?[]:(await catalog()).filter(d=>linked.includes(d.key));
  const today=new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Seoul"});
  const birth=member.birth_date;
  const age=birth?Number(today.slice(0,4))-Number(birth.slice(0,4))-Number(today.slice(5)<birth.slice(5)):0;
  const ageGroup=age>=50?"50대 이상":Math.floor(age/10)+"0대";
  const caseId=!office&&member.linked_case
  const read=(path:string)=>supabaseAdminRequest(path).then(r=>r.json())
  const [rows,operations,files]:[Entry[],OperationRow[],{records?:{id:string,testName:string,sharedPath?:string,resultFile?:{path:string},deletedAt?:string}[]}[]]=await Promise.all([
    read(items+"?select=purge_at,seen,id,kind,body,details,sender,sent_at&kind=neq.chat&order=sent_at.desc&client_id=eq."+id),
    caseId?read('/rest/v1/counseling_requests?select=id,data,created_at&data->>type=in.(aude-appointment,aude-charge)&data->>clientId=eq.'+caseId).then(list=>list.filter(trustedOperation)):[],
    caseId?read('/rest/v1/counseling_requests?select=records:data->assessments&id=eq.'+caseId):[]
  ])
  const shared=files[0]?.records||[]
  const requests=rows.filter(r=>r.kind==="request");
  const bookings=operations.filter(({data:d})=>d.type==='aude-appointment'&&d.status==='예약'&&!d.archived&&Date.parse(d.startAt!)+(d.duration||60)*60000>Date.now()).map(({id,data:d})=>({id,body:d.kind,details:{start:d.startAt!,amount:String(d.amount||0),link:d.meet||''}}))
  if(!operations.some(r=>r.data.type==='aude-appointment'))for(const b of rows.filter(r=>r.kind==='booking'&&Date.parse(r.details.start)+3600000>Date.now()))bookings.push({id:b.id,body:b.body,details:{start:b.details.start,amount:b.details.amount,link:b.details.link}})
  bookings.sort((a,b)=>a.details.start.localeCompare(b.details.start))
  const pending = rows.filter(row=>row.sender==="client" && row.kind==="file" && !row.seen).map(row=>row.id);
  const action=()=>save.bind(null,id,office,randomUUID());
  return <div className="memberDesk">
    {!section&&<div className="deskIdentity"><strong>{member.name} 님</strong><span>{maskedContact(member)}</span></div>}
    {!office&&<Preference id={id} office={false}/>}
    {shared.filter(r=>!r.deletedAt&&r.sharedPath&&r.sharedPath===r.resultFile?.path).map(r=><a key={r.id} href={'/account/result?id='+r.id}>{r.testName} · 결과 PDF 보기 ↗</a>)}
    {!section&&requests.length>0 && <nav aria-label="상담실 바로가기">
      <a href="#conversation">1:1 대화</a><a href="#requests">신청 내역</a>
      <a href="#documents">공유 파일</a>{office && <a href="#booking">예약 등록</a>}
    </nav>}
    {office && pending.length>0 && <form action={markReviewed.bind(null,id,pending)}>
      <button>서류 {pending.length}건 확인 완료</button>
    </form>}
    {error && <p role="alert">{error==="changed"?"양식이 변경되었습니다. 새 양식을 확인하고 다시 제출해 주세요.":error==="booking"?"예정된 날짜와 Google Meet 주소를 확인해 주세요.":error==="file"?"700KB 이하의 PDF, JPG, PNG를 선택해 주세요.":"저장하지 못했어요. 입력 내용을 확인해 주세요."}</p>}
    {saved && <p role="status">{saved==="request"?"신청 완료 · 1:1 대화에서 일정을 조율해 주세요.":"저장했습니다."}</p>}
    {section!=="papers"&&bookings.map(b=><section className="deskBooking" key={b.id}><h2>{date(b.details.start)} · 한국 시간</h2>
      <p>{b.body} {b.details.amount && Number(b.details.amount).toLocaleString()+"원"}</p>
      {b.details.link&&<a href={b.details.link} target="_blank" rel="noreferrer">Google Meet 입장하기 ↗</a>}</section>)}
    {!section&&<Panel id={id} office={office}/>}
    {!office&&!section&&operations.filter(({data:d})=>d.type==='aude-charge'&&!d.archived&&chargeTotals(d).due>0).map(r=><section className="deskBooking" key={r.id}><h2>결제 안내</h2><p>{r.data.title} · {chargeTotals(r.data).due.toLocaleString('ko-KR')}원</p><a href="#conversation">결제 방법 문의 ↗</a></section>)}
    {!office && <details className="application" open={!!intent||!requests.length}><summary>상담 · 심리검사 신청</summary>
      <form action={action()}>
        <input type="hidden" name="kind" value="request"/>
        {birth?<input type="hidden" name="age" value={ageGroup}/>:<label>연령대<select name="age" required defaultValue=""><option disabled value="">선택</option>{["10대","20대","30대","40대","50대 이상"].map(a=><option key={a}>{a}</option>)}</select></label>}
        <div className="applyProfile">{[member.name,member.phone, birth&&birth+' (만 '+age+'세)',member.gender,member.region].filter(Boolean).join(' · ')}</div>
        <ServicePicker email={member.delivery_email||member.email||""} intent={intent} forms={forms}/>

      </form></details>}
    {section!=="papers"&&<section id="requests"><h2>신청 내역</h2>{!requests.length && <p>신청 내역 없음</p>}
      {requests.map(r=><details open={office && r===requests[0]} key={r.id}><summary>{office&&section==="registered"&&Array.isArray(r.details.docs)&&r.details.receipt?r.body.split(" · ")[0]:r.body} · {date(r.sent_at)}{office && r.purge_at && Date.parse(r.purge_at)-Date.now()<=30*86400000 && " · 파기 임박"}</summary>
      {office && r.purge_at && <p>미확정 시 파기 예정 · {date(r.purge_at)}</p>}
      {office&&section==="registered"&&Array.isArray(r.details.docs)&&typeof r.details.receipt==="object"&&r.details.receipt?<IntakeSummary person={[member.name,member.gender,member.birth_date&&'만 '+age+'세',member.region,member.phone,member.delivery_email||member.email].filter(Boolean).join(' · ')} docs={r.details.docs} answers={(r.details.receipt as Receipt).answers||{}} label={r.body}/>:<>{office&&section==="registered"&&<IntakeSummary docs={[]} answers={{}} label={r.body}/>}<p>{r.details.age} · {r.details.time}</p><p>{r.details.reason}</p></>}{!office&&r.details.receipt&&<a href={'/forms?app=1&id='+r.id+'&member='+id+(office?'&office=1':'')}>신청서와 동의 내역 보기</a>}</details>)}</section>}
    {(requests.length>0 || rows.some(r=>r.kind==="file"||r.kind==="booking")) && <>
      {!section&&<div id="conversation"><Room key={id} memberId={id} clientId={office?id:undefined}/></div>}
      {section!=="info"&&section!=="registered"&&<section id="documents"><h2>공유 파일</h2>
        {rows.filter(r=>r.kind==="file" && r.details.category!=="학생 인증 완료" && r.details.category!=="재학증명서").map(r=><p key={r.id}>{date(r.sent_at)} · {r.details.category} · <a href={'/account/file?member='+id+'&file='+r.id+(office?'&office=1':'')}>{r.body}</a></p>)}
        <details><summary>＋ 파일 보내기</summary><form action={action()}>
          <input type="hidden" name="kind" value="file"/>
          {office&&<input type="hidden" name="category" value="공유 자료"/>}
          <label><Attachment caption="파일 첨부" hint="PDF · JPG · PNG / 700KB" required name="file" accept=".pdf,.jpg,.jpeg,.png"/></label>
          <button>파일 보내기</button>
        </form></details>
      </section>}
    </>}
  </div>;
}


