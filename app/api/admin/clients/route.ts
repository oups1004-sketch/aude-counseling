import {previewVisits} from '../../../lib/preview-visits'
import {slots} from '../../../lib/exam-order'
import {chargeTotals,chargeStatus,validDate} from "../../../lib/operations-model"
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { supabaseAdminRequest, verifyAdminSession } from "../../../lib/supabase";

import { getOperations } from "../../../lib/operations";
import { isConfirmedClient } from "../../../lib/client-eligibility";

export const runtime = "nodejs";

type DbRow = {
  id: string;
  created_at: string;
  status: string;
  data: Record<string, unknown> | null;
};

type SessionRecord = {
  id: string;
  date: string;
  sessionNo: number;
  summary: string;
  nextPlan: string;
};

async function authorized() {
  const store = await cookies();
  return verifyAdminSession(store.get("aude_admin_token")?.value);
}

function text(value: unknown, max = 2000) {
  return String(value ?? "").trim().slice(0, max);
}

function clientCode(row: DbRow) {
  const saved = text(row.data?.clientCode, 40);
  if (saved) return saved;
  const year = new Date(row.created_at).getFullYear();
  return `C-${year}-${row.id.slice(0, 5).toUpperCase()}`;
}

function clientItem(row: DbRow) {
  const data = row.data || {};
  const sessions = Array.isArray(data.sessions) ? data.sessions : [];
  return {
    id: row.id,
    clientCode: clientCode(row),
    name: text(data.clientName || data.name, 80) || "이름 미입력",
    contact: text(data.clientContact || data.contact, 120) || null,
    ageGroup: text(data.ageGroup, 40) || null,
    service: text(data.service, 80) || null,
    status: text(data.clientStatus || row.status, 30) || "진행",
    startedAt: text(data.startedAt, 20) || row.created_at.slice(0, 10),
    nextSessionAt: text(data.nextSessionAt, 40) || null,
    goal:text(data.counselingGoal,2000),
    complaint:text(data.primaryComplaint,4000),
    memo: text(data.clientMemo, 5000) || null,
    assessments: slots(data.assessments),
    sessions,
    sessionCount: sessions.length,
    sourceReason: text(data.reason, 1000) || null,
    createdAt: row.created_at,
  };
}

async function getRows(id="") {
  const response = await supabaseAdminRequest(
    "/rest/v1/counseling_requests?select=id,created_at,status,data&order=created_at.desc&limit=1000&data->>adminManagedClient=eq.true"+(id?"&id=eq."+id:""),
  );
  return (await response.json()) as DbRow[];
}

async function timelineProfiles(){
  async function pages<T>(path:string){
    const all:T[]=[]
    for(;;){
      const rows:T[]=await (await supabaseAdminRequest('/rest/v1/'+path+'&order=id&limit=500&offset='+all.length)).json()
      all.push(...rows)
      if(rows.length<500)return all
    }
  }
  const [members,forms]=await Promise.all([
    pages<{id:string;linked_case:string;gender:string;birth_date:string;region:string;created_at:string;case_no:string}>('aude_members?select=id,linked_case,gender,birth_date,region,created_at,case_no&linked_case=not.is.null&withdrawn_at=is.null'),
    pages<{client_id:string;created_at:string;signed_at:string|null}>('aude_form_packets?select=client_id,created_at,signed_at&cancelled_at=is.null&titles=like.*'+encodeURIComponent('개인심리상담')+'*')
  ])
  const latest=new Map<string,typeof forms[number]>()
  for(const f of forms){
    const old=latest.get(f.client_id)
    if(!old||(!!old.signed_at===!!f.signed_at?old.created_at<f.created_at:!!f.signed_at))latest.set(f.client_id,f)
  }
  return new Map(members.map(m=>{
    const f=latest.get(m.id)
    const today=new Date(Date.now()+32400000).toISOString().slice(0,10)
    const b=m.birth_date
    const age=b?Number(today.slice(0,4))-Number(b.slice(0,4))-Number(today.slice(5)<b.slice(5)):null
    return [m.linked_case,{age,gender:m.gender,region:m.region,joined:m.created_at,code:m.case_no,requested:f?.created_at,signed:f?.signed_at}] as const
  }))
}

async function caseForms(id:string){
  const [member]=await (await supabaseAdminRequest('/rest/v1/aude_members?select=id&withdrawn_at=is.null&linked_case=eq.'+id)).json()
  if(!member)return []
  return (await supabaseAdminRequest('/rest/v1/aude_form_packets?select=created_at,signed_at&cancelled_at=is.null&titles=like.*'+encodeURIComponent('개인심리상담')+'*&client_id=eq.'+member.id)).json()
}

export async function GET(request: Request) {
  if (!(await authorized())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    if (request?.url && new URL(request.url).searchParams.get("view") === "schedule") {
      const rows = await getRows();
      return NextResponse.json(rows.filter(row => isConfirmedClient(row.data)).map(row => {
        const {id, name, status, clientCode,sessions} = clientItem(row);
        return {id, name, status, clientCode,lastSessionNo:Math.max(0,...sessions.map((s:SessionRecord)=>Number(s.sessionNo)||0))};
      }));
    }
    const detail=request?.url?new URL(request.url).searchParams.get("client")||"":""
    if(detail&&!/^[0-9a-f-]{36}$/i.test(detail))return NextResponse.json([],{status:400})
    const timeline=request?.url&&new URL(request.url).searchParams.get("view")==="timeline"&&!detail
    const [forms,profiles,rows, operations, requests] = await Promise.all([detail?caseForms(detail).catch(()=>null):[],timeline?timelineProfiles().catch(()=>null):null,getRows(detail), getOperations(detail||undefined),
      supabaseAdminRequest('/rest/v1/aude_request_queue?select=linked_case,sent_at,body&state=in.('+encodeURIComponent('등록,접수,확정')+')&linked_case='+(detail?'eq.'+detail:'not.is.null')+'&limit=1000').then(r=>r.json()).catch(()=>[])
    ]);
    operations.push(...await previewVisits(detail||undefined))
    const applied=new Map<string,string>()
    if(Array.isArray(requests))for(const r of requests)if(r.sent_at&&r.linked_case&&/^(개인상담|심리검사|맞춤형 검사)/.test(r.body)&&(!applied.has(r.linked_case)||applied.get(r.linked_case)!<r.sent_at))applied.set(r.linked_case,r.sent_at)
    const requestTypes=new Map<string,Set<string>>()
    if(Array.isArray(requests))for(const r of requests){if(!r.linked_case||typeof r.body!=='string')continue;const types=requestTypes.get(r.linked_case)||new Set<string>();if(r.body.startsWith('개인상담'))types.add('개인상담');else if(/심리검사|맞춤형 검사|해석상담/.test(r.body))types.add('심리검사');requestTypes.set(r.linked_case,types)}

    const appointments = operations.filter(r => r.data.type === "aude-appointment" && !r.data.archived);
    const byClient=new Map<string,typeof appointments>()
    const now=Date.now()
    for(const row of appointments){
      const id=row.data.clientId
      if(!id)continue
      const list=byClient.get(id)
      if(list)list.push(row)
      else byClient.set(id,[row])
    }
    const futureFor = (list:typeof appointments)=>list.filter(r => r.data.status === "예약" && Date.parse(r.data.startAt!) >= now).sort((a,b) => a.data.startAt!.localeCompare(b.data.startAt!));
    const balances=new Map<string,string>()
    for(const {data:d} of operations){
      if(d.type!=="aude-charge"||d.archived||!d.clientId)continue
      const status=chargeTotals(d).due?"미수납":chargeStatus(d)
      const previous=balances.get(d.clientId)
      balances.set(d.clientId,!previous||previous===status?status:[previous,status].includes("미수납")?"미수납":"내역 보기")
    }
    const clients = rows.filter((row) => isConfirmedClient(row.data)).map(row => {
      const item = clientItem(row);
      const {id,name,contact,clientCode,status,service,sessionCount}=item
      const own=byClient.get(id)??[]
      const upcoming=futureFor(own)
      const counseling=own.filter(r=>r.data.kind==='개인상담')
      const completed=counseling.filter(r=>r.data.status==='완료').length
      const booked=counseling.some(r=>r.data.status==='예약'&&Date.parse(r.data.startAt!)>=now)
      const tests=item.assessments.filter(a=>!a?.deletedAt).map(a=>text(a?.testName,80)).filter(Boolean)
      const next=upcoming.find(r=>r.data.clientId===id&&r.data.kind==='개인상담')
      const interpretation=upcoming.find(r=>r.data.clientId===id&&r.data.kind==='해석상담')
      const stages=item.assessments.filter(a=>a&&!a.deletedAt).map(a=>own.some(r=>r.data.status==='완료'&&r.data.assessmentKeys?.includes('slot:'+a.id))?'해석 완료':a.status)
      const examStage=['발송 전','검사 진행 중','해석 대기','해석 완료'].find(v=>stages.includes(v))
      const lastDate=counseling.filter(r=>r.data.status==='완료').map(r=>r.data.startAt!).sort().at(-1)
      // Only separately requested tests count as a service, not tests included in counseling.
      const serviceTypes:string[]=[]
      if(requestTypes.get(id)?.has('개인상담')||/개인상담|온라인|대면상담/.test(service||'')||counseling.some(r=>!['취소','불참'].includes(r.data.status||''))||item.assessments.some(a=>a?.usage==='개인상담 중 심리검사'))serviceTypes.push('개인상담')
      if(requestTypes.get(id)?.has('심리검사')||/심리검사|해석상담|맞춤형 검사/.test(service||'')||item.assessments.some(a=>!a?.deletedAt&&a?.usage==='심리검사 신청'))serviceTypes.push('심리검사')
      const history=timeline?{
        profile:profiles?.get(id),registered:item.createdAt,applied:applied.get(id),
        recent:counseling.filter(r=>r.data.status==='완료'&&r.data.startAt).sort((a,b)=>Date.parse(a.data.startAt!)-Date.parse(b.data.startAt!)).slice(-3).map(({data})=>({date:data.startAt,no:data.sessionNo})),
        reserved:next?.data.startAt,
        interpreted:own.filter(r=>r.data.kind==='해석상담'&&r.data.status==='완료').map(r=>r.data.startAt).sort().at(-1),
        sent:item.assessments.filter(a=>a&&!a.deletedAt&&a.status!=='발송 전'&&a.date).map(a=>a.date).sort().at(-1),
        paid:balances.get(id)==='수납 완료'?operations.filter(r=>r.data.clientId===id&&r.data.type==='aude-charge'&&!r.data.archived).flatMap(r=>(r.data.payments||[]).filter(p=>!p.voided).map(p=>p.date)).sort().at(-1):undefined
      }:undefined
      const milestones:{label:string;date:string;note?:string}[]=[]
      if(detail){
        const add=(label:string,date?:string)=>{if(date&&Number.isFinite(Date.parse(date)))milestones.push({label,date})}
        if(Array.isArray(requests))for(const r of requests){
          if(r.linked_case===id&&/^(개인상담|심리검사|맞춤형 검사)/.test(r.body))add(r.body.startsWith('개인상담')?'상담 신청':'검사 신청',r.sent_at)
        }
        if(!milestones.length)add('등록',item.createdAt)
        for(const f of forms||[]){
          add('동의 요청',f.created_at)
          add('서명 완료',f.signed_at)
        }
        const day=(v:string)=>new Date(Date.parse(v)+32400000).toISOString().slice(0,10)
        const recorded=new Set<string>()
        for(const {data:d,cancelRequest} of own){
          if(!d.startAt||!Number.isFinite(Date.parse(d.startAt)))continue
          if(d.status==='취소'||d.status==='불참'){
            const reason=d.status==='취소'&&cancelRequest?.reason?.trim()
            milestones.push({label:d.status==='취소'?'취소':'노쇼',date:d.startAt,
              note:[d.kind,reason?'취소 요청 사유 · '+reason:d.memo?.trim()?'일정 메모 · '+d.memo.trim():''].filter(Boolean).join(' · ')})
            continue
          }
          if(!['완료','예약'].includes(d.status||''))continue
          const done=d.status==='완료'
          const base=d.kind==='개인상담'?(d.sessionNo?d.sessionNo+'회기':'상담'):d.kind==='해석상담'?'해석':'검사'
          add(base+(done?' 완료':' 예정'),d.startAt)
          if(done&&d.kind==='개인상담')recorded.add(day(d.startAt)+'/'+(d.sessionNo||''))
        }
        for(const r of item.sessions as SessionRecord[]){
          if(!r.date||!Number.isFinite(Date.parse(r.date)))continue
          const key=day(r.date)+'/'
          if(!recorded.has(key+r.sessionNo)&&!recorded.has(key))add((r.sessionNo?r.sessionNo+'회기':'상담')+' 기록',r.date)
        }
        const testsSeen=new Set<string>()
        for(const a of item.assessments){
          if(!a||a.deletedAt)continue
          for(const [label,date] of [['검사 발송',a.status==='발송 전'?null:a.date],['검사 완료',a.completedDate],['결과 전달',a.reportSentDate]]){
            if(date&&!testsSeen.has(label+date)){add(label,date);testsSeen.add(label+date)}
          }
        }
        const paidSeen=new Set<string>()
        for(const {data:d} of operations){
          if(d.type!=='aude-charge'||d.clientId!==id||d.archived)continue
          for(const p of d.payments||[]){
            if(p.voided||p.batchId&&paidSeen.has(p.batchId+p.direction))continue
            if(p.batchId)paidSeen.add(p.batchId+p.direction)
            add(p.direction==='refund'?'환불':'수납',p.date)
          }
        }
        milestones.sort((a,b)=>Date.parse(a.date)-Date.parse(b.date))
      }
      const summary={history,serviceTypes,balance:balances.get(id)||"내역 없음",lastDate,nextNo:next?.data.sessionNo,examStage,examDate:interpretation?.data.startAt,id,name,contact,clientCode,status,service,sessionCount,completed,booked,tests}
      return {...(detail?{...item,milestones,formsUnavailable:forms===null,serviceTypes,charges:operations.filter(r=>r.data.type==="aude-charge"&&r.data.clientId===id).map(({id,data:d})=>({id,title:d.title,date:d.date,status:chargeStatus(d),...chargeTotals(d),payments:(d.payments||[]).filter(p=>!p.voided).map(({date,method,direction,amount})=>({date,method,direction,amount}))}))}:summary), nextSessionAt: byClient.has(row.id) ? next?.data.startAt || null : item.nextSessionAt};
    });
    return NextResponse.json(clients);
  } catch (error) {
    console.error("Client list failed", error);
    return NextResponse.json({ error: "내담자 목록을 불러오지 못했습니다." }, { status: 500 });
  }
}

export async function POST() {
  if (!(await authorized())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ error: "접수 화면에서 상담·심리검사 신청을 확정하면 내담자로 자동 등록됩니다." }, { status: 409 });
}

export async function PATCH(request: Request) {
  if (!(await authorized())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const input = await request.json();
    const id = text(input.id, 80);
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    const currentResponse = await supabaseAdminRequest(
      `/rest/v1/counseling_requests?id=eq.${encodeURIComponent(id)}&select=id,created_at,status,data&limit=1`,
    );
    const rows = (await currentResponse.json()) as DbRow[];
    const row = rows[0];
    if (!row || !isConfirmedClient(row.data)) {
      return NextResponse.json({ error: "내담자를 찾지 못했습니다." }, { status: 404 });
    }

    const data = row.data || {};
    const sessions = Array.isArray(data.sessions) ? [...data.sessions] : [];

    let savedSession:SessionRecord|undefined;
    if (input.session) {
      const sessionInput = input.session as Record<string, unknown>;
      const sessionId=sessionInput.id===undefined?undefined:text(sessionInput.id,80);
      const sessionNo=Number(sessionInput.sessionNo);
      const date=sessionInput.date;
      const summary=text(sessionInput.summary,8000);
      if(!Number.isInteger(sessionNo)||sessionNo<1||sessionNo>999||!validDate(date)||!summary){
        return NextResponse.json({error:"회기 번호, 상담일, 회기 요약을 확인해 주세요."},{status:400});
      }
      const index=sessionId?sessions.findIndex((s:SessionRecord)=>s.id===sessionId):-1;
      if(sessionId&&index<0)return NextResponse.json({error:"수정할 회기 기록을 찾지 못했습니다."},{status:404});
      if(index>=0){
        const previous=sessionInput.previous as SessionRecord|undefined;
        const current=sessions[index] as SessionRecord;
        if(!previous||previous.id!==current.id||previous.date!==current.date||previous.sessionNo!==current.sessionNo||previous.summary!==current.summary||previous.nextPlan!==current.nextPlan){
          return NextResponse.json({error:"다른 곳에서 회기 기록을 수정했습니다. 화면을 다시 열고 확인해 주세요."},{status:409});
        }
      }
      if(sessions.some((s:SessionRecord,i:number)=>i!==index&&Number(s.sessionNo)===sessionNo)&&(index<0||Number(sessions[index].sessionNo)!==sessionNo)){
        return NextResponse.json({error:"이미 등록된 회기입니다. 기존 회기 기록의 수정 버튼을 이용해 주세요."},{status:409});
      }
      savedSession={
        ...(index>=0?sessions[index]:{}),
        id:sessionId||crypto.randomUUID(),
        date, sessionNo, summary, nextPlan:text(sessionInput.nextPlan,4000)
      };
      if(index>=0)sessions[index]=savedSession;
      else sessions.push(savedSession);
    }

    const status = text(input.status, 30) || text(data.clientStatus, 30) || row.status || "진행";
    if (!["진행", "휴식", "종결"].includes(status)) return NextResponse.json({ error: "잘못된 상담 상태입니다." }, { status: 400 });
    const nextData = {
      ...data,
      adminManagedClient: true,
      clientCode: text(data.clientCode, 40) || clientCode(row),
      clientName: input.name === undefined ? text(data.clientName || data.name, 80) : text(input.name, 80),
      clientContact: input.contact === undefined ? text(data.clientContact || data.contact, 120) : text(input.contact, 120),
      clientStatus: status,
      startedAt: input.startedAt === undefined ? text(data.startedAt, 20) : text(input.startedAt, 20),
      nextSessionAt: input.nextSessionAt === undefined ? text(data.nextSessionAt, 40) : text(input.nextSessionAt, 40),
      counselingGoal:input.goal===undefined?text(data.counselingGoal,2000):text(input.goal,2000),
      primaryComplaint: input.complaint===undefined?text(data.primaryComplaint,4000):text(input.complaint,4000),
      clientMemo: input.memo === undefined ? text(data.clientMemo, 5000) : text(input.memo, 5000),
      sessions,
    };

    // Compare and write the full record in the request body. This avoids long URLs
    // and prevents sensitive counseling notes from being placed in query parameters.
    const savedResponse=await supabaseAdminRequest('/rest/v1/rpc/aude_save_client_details',{
      method:"POST",
      body:JSON.stringify({client_key:id,expected_data:row.data,next_data:nextData,next_status:status==="종결"?"종결":"진행"})
    });
    if(await savedResponse.json()!==true)return NextResponse.json({error:"다른 변경사항이 저장되었습니다. 다시 열고 저장해 주세요."},{status:409});
    return NextResponse.json({ok:true,session:savedSession});

  } catch (error) {
    console.error("Client update failed", error);
    return NextResponse.json({ error: "내담자 정보를 저장하지 못했습니다." }, { status: 500 });
  }
}





