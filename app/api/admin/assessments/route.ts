import {slots} from '../../../lib/exam-order'
import {notify} from '../../../forms/delivery'
import {getOperations} from '../../../lib/operations'
import { seoulDate,validDate } from '../../../lib/operations-model';
import { stockMovements,assessmentSources } from '../../../lib/assessment-hub';
import { stockSummary } from '../../../lib/assessment-hub-model';
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { supabaseAdminRequest, verifyAdminSession } from "../../../lib/supabase";

import { assessmentStates, assessmentStatus } from "../../../lib/assessment-status";

export const runtime = "nodejs";
const bucket = "aude-assessment-private";
const states = assessmentStates;
const clean = (v: unknown, max = 2000) => String(v ?? "").trim().slice(0, max);
type Attachment = { path: string; name: string };
type RecordItem = {reportSentDate?:string;sharedPath?:string; performedDate?:string; completedDate?:string; scheduledDate?:string; id: string; testName: string; date: string; status: string; scores: string; note: string; deliveryText?: string; interpretationDate: string; reaction: string; resultFile?: Attachment; summaryFile?: Attachment; updatedAt: string; stockItemId?: string; deletedAt?: string };
async function authorized() {
  return verifyAdminSession((await cookies()).get("aude_admin_token")?.value);
}
async function client(id: string) {
  if (!/^[a-f0-9-]{36}$/i.test(id)) throw new Error("내담자 번호를 확인해 주세요.");
  const response = await supabaseAdminRequest(`/rest/v1/counseling_requests?id=eq.${encodeURIComponent(id)}&select=data&limit=1`);
  const rows = await response.json();
  if (!rows[0]?.data?.adminManagedClient) throw new Error("내담자를 찾지 못했습니다.");
  return rows[0].data as Record<string, unknown>;
}
async function ensureBucket() {
  const response = await supabaseAdminRequest("/storage/v1/bucket");
  const buckets = await response.json() as Array<{ id: string; public: boolean }>;
  const existing = buckets.find((b) => b.id === bucket);
  if (existing?.public) throw new Error("파일 저장소가 비공개로 설정되어 있지 않습니다.");
  if (existing) return;
  try {
    await supabaseAdminRequest("/storage/v1/bucket", { method: "POST", body: JSON.stringify({ id: bucket, name: bucket, public: false, file_size_limit: 3145728, allowed_mime_types: ["application/pdf"] }) });
  } catch (error) {
    const check = await supabaseAdminRequest("/storage/v1/bucket");
    const list = await check.json() as Array<{ id: string; public: boolean }>;
    if (!list.some((b) => b.id === bucket && !b.public)) throw error;
  }
}
export async function GET(request: Request) {
  if (!await authorized()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const params = new URL(request.url).searchParams;
    const data = await client(params.get("clientId") || "");
    const records = (slots(data.assessments)) as RecordItem[];
    if(params.get('kind')==='records')return NextResponse.json({records},{headers:{'Cache-Control':'private, no-store'}})
    const record = records.find((r) => r.id === params.get("recordId") && !r.deletedAt);
    const file = params.get("kind") === "summary" ? record?.summaryFile : record?.resultFile;
    if (!file) return NextResponse.json({ error: "파일을 찾지 못했습니다." }, { status: 404 });
    const response = await supabaseAdminRequest(`/storage/v1/object/authenticated/${bucket}/${file.path}`);
    return new Response(response.body, { headers: { "Content-Type": "application/pdf", "Content-Disposition": "inline; filename*=UTF-8''" + encodeURIComponent(file.name), "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return NextResponse.json({ error: "파일을 불러오지 못했습니다." }, { status: 400 });
  }
}
export async function POST(request: Request) {
  if (!await authorized()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const uploaded: string[] = [];
  try {
    if (Number(request.headers.get("content-length") || 0) > 4400000) throw new Error("파일은 각각 3MB, 두 파일 합계 4MB 이하로 첨부해 주세요.");
    const form = await request.formData();
    const totalBytes = ["resultFile", "summaryFile"].reduce((sum, key) => {
      const file = form.get(key);
      return sum + (file instanceof File ? file.size : 0);
    }, 0);
    if (totalBytes > 4194304) throw new Error("두 PDF 파일의 합계는 4MB 이하여야 합니다.");
    const id = clean(form.get("clientId"), 80);
    const data = await client(id);
    const records = (slots(data.assessments)) as RecordItem[];
    const editId = clean(form.get("recordId"), 80);
    const old = records.find((r) => r.id === editId);
    const requestId=clean(form.get("requestId"),80);
    if(requestId&&!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(requestId))throw new Error("저장 요청을 확인해 주세요.");
    if(!editId&&requestId&&records.some(r=>r.id===requestId))return NextResponse.json({records});
    if (old?.deletedAt) throw new Error("먼저 검사 기록을 복원해 주세요.");
    if (editId && !old) throw new Error("수정할 검사 기록을 찾지 못했습니다.");
    if (!old && records.length >= 200) throw new Error("내담자별 검사 기록은 최대 200개까지 등록할 수 있습니다.");
    if (old && clean(form.get("updatedAt"), 80) !== old.updatedAt) throw new Error("기록이 변경되었습니다. 새로고침 후 다시 확인해 주세요.");
    const testName = clean(form.get("testName"), 100);
    const date=clean(form.get("date"),20), interpretationDate=clean(form.get("interpretationDate"),20);
    if ((date&&!validDate(date))||(interpretationDate&&!validDate(interpretationDate))) throw new Error("날짜를 확인해 주세요.");
    if(date&&interpretationDate&&interpretationDate<date) throw new Error("해석일은 실시일보다 빠를 수 없습니다.");
    const stockItemId=old?.stockItemId||clean(form.get("stockItemId"),80);
    if(stockItemId&&!old?.stockItemId){
      const operations=await getOperations()
      const [movements,sources]=await Promise.all([stockMovements(operations),assessmentSources()])
      const item=stockSummary(movements,sources.entries,sources.usage).find(s=>s.id===stockItemId)
      if(!item||item.remaining<=0||item.name.trim().toLowerCase()!==testName.trim().toLowerCase())throw Error('검사명과 보유 검사지 수량을 확인해 주세요.')
    }
    const manualOnly=form.get('manualOnly')==='1'
    const performedDate=form.has('performedDate')?clean(form.get('performedDate'),20):old?.performedDate||''
    if(performedDate&&!validDate(performedDate)||performedDate&&interpretationDate&&interpretationDate<performedDate)throw Error('검사 실시일을 확인해 주세요.')
    const completedDate=form.has('completedDate')?clean(form.get('completedDate'),20):old?.completedDate||''
    const scheduledDate=form.has('scheduledDate')?clean(form.get('scheduledDate'),20):old?.scheduledDate||''
    if([completedDate,scheduledDate].some(d=>d&&!validDate(d))||date&&completedDate&&completedDate<date||completedDate&&scheduledDate&&scheduledDate<completedDate)throw Error('검사 진행 날짜를 확인해 주세요.')
    const stage=clean(form.get('stage'),30)||old?.status||'발송 전'
    const status=interpretationDate||(old&&!old.interpretationDate&&assessmentStatus(old.status)==="해석 완료")?"해석 완료":stage;
    if (!testName || !states.includes(status)) throw new Error("검사명과 진행 상태를 확인해 주세요.");
    const reportSentDate=form.has('reportSentDate')?clean(form.get('reportSentDate'),20):old?.reportSentDate||''
    if(reportSentDate&&(!validDate(reportSentDate)||reportSentDate>seoulDate()))throw Error('결과지 발송일을 확인해 주세요.')
    const record: RecordItem = { ...old, reportSentDate, performedDate,completedDate,scheduledDate, id: old?.id || requestId || crypto.randomUUID(), testName, stockItemId, date: clean(form.get("date"), 20), status, deliveryText: form.has("deliveryText") ? clean(form.get("deliveryText"), 16000) : old?.deliveryText || "", scores: form.has("scores")?clean(form.get("scores"),16000):old?.scores||"", note: clean(form.get("note"), 8000), interpretationDate: clean(form.get("interpretationDate"), 20), reaction: form.has("reaction")?clean(form.get("reaction"),4000):old?.reaction||"", updatedAt: new Date().toISOString() };
    for (const key of ["resultFile", "summaryFile"] as const) {
      const file = form.get(key);
      if (!(file instanceof File) || !file.size) continue;
      if (file.size > 3145728) throw new Error("PDF 파일은 각각 3MB 이하로 첨부해 주세요.");
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") throw new Error("PDF 파일만 첨부할 수 있습니다.");
      await ensureBucket();
      const path = `${id}/${record.id}/${crypto.randomUUID()}.pdf`;
      await supabaseAdminRequest(`/storage/v1/object/${bucket}/${path}`, { method: "POST", headers: { "Content-Type": "application/pdf" }, body: bytes });
      uploaded.push(path);
      record[key] = { path, name: clean(file.name, 160) || "검사결과.pdf" };
    }
    if(form.has('shareResult')&&record.resultFile)record.sharedPath=record.resultFile.path
    else if(!manualOnly||old?.resultFile?.path!==record.resultFile?.path)delete record.sharedPath
    if (old) records[records.findIndex((r) => r.id === record.id)] = record;
    else records.unshift(record);
    // Compare the JSON snapshot so simultaneous memo/session saves cannot be overwritten.
    const response = await supabaseAdminRequest(`/rest/v1/counseling_requests?id=eq.${encodeURIComponent(id)}&data=eq.${encodeURIComponent(JSON.stringify(data))}`, {
      method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ data: { ...data, assessments: records } }),
    });
    const saved = await response.json();
    if (!saved.length) throw new Error("다른 변경사항이 저장되었습니다. 새로고침 후 다시 저장해 주세요.");
    for (const key of ["resultFile", "summaryFile"] as const) {
      if (old?.[key] && old[key]?.path !== record[key]?.path) {
        await supabaseAdminRequest(`/storage/v1/object/${bucket}`, { method: "DELETE", body: JSON.stringify({ prefixes: [old[key]!.path] }) }).catch(() => undefined);
      }
    }
    let notice=''
    if(!manualOnly&&status==='검사 진행 중'&&old?.status!==status){
     notice='발송 상태 저장 · 안내 미전송'
     try{
      const [m]=await (await supabaseAdminRequest('/rest/v1/aude_members?select=id&linked_case=eq.'+id)).json()
      if(m){
       await supabaseAdminRequest('/rest/v1/member_preview_items',{method:'POST',body:JSON.stringify({client_id:m.id,kind:'chat',sender:'office',body:'검사가 발송되었습니다. 모든 검사를 완료하신 뒤 이 대화에 알려 주세요. 해석상담 일정을 조율하겠습니다.'})})
       notice='대화방 안내 완료 · 외부 알림 미발송'
       if(await notify(m.id,'ASSESSMENT',record.id,clean(form.get('via'),12)))notice='대화방 안내 완료 · 외부 알림 접수'
      }
     }catch{}
    }
    return NextResponse.json({ records,notice });
  } catch (error) {
    if (uploaded.length) await supabaseAdminRequest(`/storage/v1/object/${bucket}`, { method: "DELETE", body: JSON.stringify({ prefixes: uploaded }) }).catch(() => undefined);
    return NextResponse.json({ error: error instanceof Error && !error.message.startsWith("Supabase") ? error.message : "검사 기록을 저장하지 못했습니다. 연결 상태를 확인해 주세요." }, { status: 400 });
  }
}

