import {slots} from '../../../lib/exam-order'
import { assessmentFiles,cleanupAssessmentFiles } from '../../../lib/assessment-deletion';
import { NextResponse } from 'next/server';
import { admin,error,privateHeaders,validId } from '../../../lib/tat';
import { patchClientSnapshot,assessmentSources,stockMovements,insertStock } from '../../../lib/assessment-hub';
import { linkInterpretation,stockSummary } from '../../../lib/assessment-hub-model';
import { getOperations,insertOperation,getOperation } from '../../../lib/operations';
import { text,validDate,paymentMethods,paymentAccount,amount } from '../../../lib/operations-model';
import { supabaseAdminRequest } from '../../../lib/supabase';
export const runtime='nodejs';
export async function GET(request:Request){
 if(!await admin())return NextResponse.json({error:'관리자 로그인이 필요합니다.'},{status:401,headers:privateHeaders});
 try{const clientId=new URL(request.url).searchParams.get('clientId')||undefined;
 if(clientId&&['schedule','detail'].some(k=>new URL(request.url).searchParams.get(k)==='1')){
  const [source,appointments]=await Promise.all([assessmentSources(clientId),getOperations(clientId,true)]);
  return NextResponse.json({entries:source.entries.filter(e=>e.clientId===clientId).map(e=>linkInterpretation(e,appointments))},{headers:privateHeaders});
 }
 const [sources,operations]=await Promise.all([assessmentSources(),getOperations()]);
 await Promise.all(sources.clients.filter(c=>c.data.assessmentFileCleanup?.length).map(c=>cleanupAssessmentFiles(c.id)));
 const all=sources;
 const operationIndex=new Map<string,typeof operations>();for(const row of operations){const id=row.data.clientId;if(!id)continue;const group=operationIndex.get(id);if(group)group.push(row);else operationIndex.set(id,[row]);}
 return NextResponse.json({entries:sources.entries.filter(e=>!clientId||e.clientId===clientId).map(e=>linkInterpretation(e,operationIndex.get(e.clientId)||[])),stock:stockSummary(await stockMovements(operations),all.entries,all.usage)},{headers:privateHeaders});
 }catch(e){return NextResponse.json({error:error(e)},{status:400,headers:privateHeaders});}
}
export async function POST(request:Request){
 if(!await admin())return NextResponse.json({error:'관리자 로그인이 필요합니다.'},{status:401,headers:privateHeaders});
 try{const i=await request.json();if(!validId(i.requestId)||!validId(i.itemId)||!validDate(i.date)||!['purchase','initial','adjustment'].includes(i.kind)||!Number.isSafeInteger(i.quantity)||Math.abs(i.quantity)>100000||i.quantity===0||(i.kind!=='adjustment'&&i.quantity<0))throw new Error('재고 수량과 날짜를 확인해 주세요.');
 const movements=await stockMovements(await getOperations());const existing=movements.find(m=>m.itemId===i.itemId);
 const name=existing?.name||text(i.name,'검사명',100,true),format=existing?.format||text(i.format,'검사지 종류',40,true);
 if(i.kind==='adjustment'&&!existing)throw new Error('등록된 검사지를 선택해 주세요.');
 const note=text(i.note||'','메모',1000,i.kind==='adjustment');
 const movement={id:i.requestId,itemId:i.itemId,name,format,date:i.date,quantity:i.quantity,kind:i.kind,note};
 if(i.kind==='purchase'){
  if(!paymentMethods.includes(i.method))throw Error('결제 수단을 선택해 주세요.')
  await insertOperation('aude-expense',{stockPurchase:movement,purchaseMethod:i.method,title:name+' · '+i.quantity+'개',category:'검사·상담 자료비',account:paymentAccount(i),date:i.date,amount:amount(i.amount,true),memo:note},i.requestId)
 }else await insertStock(movement);
 return NextResponse.json({ok:true},{headers:privateHeaders});
 }catch(e){return NextResponse.json({error:error(e)},{status:400,headers:privateHeaders});}
}
export async function PATCH(request:Request){
 if(!await admin())return NextResponse.json({error:'관리자 로그인이 필요합니다.'},{status:401,headers:privateHeaders});
 try{const i=await request.json();if(!['metadata','delete'].includes(i.action)||!validId(i.clientId)||typeof i.key!=='string'||! /^(slot|tat|rorschach):[a-f0-9-]{36}$/i.test(i.key))throw new Error('요청을 확인해 주세요.');
 const {clients,entries,projectives}=await assessmentSources(i.clientId);const c=clients.find(c=>c.id===i.clientId),entry=entries.find(e=>e.key===i.key);if(!c)throw new Error('내담자를 찾지 못했습니다.');if(!entry&&i.action==='delete'){if((await assessmentSources()).entries.some(e=>e.key===i.key))throw new Error('해당 내담자의 검사가 아닙니다.');await cleanupAssessmentFiles(c.id);return NextResponse.json({ok:true},{headers:privateHeaders});}if(!entry)throw new Error('검사 기록을 찾지 못했습니다.');
 if(i.action==='metadata'){
  if(entry.source==='slot')throw new Error('검사 슬롯에서 수정해 주세요.');
  if(entry.deletedAt)throw new Error('삭제된 검사 기록입니다.');
  if((entry.updatedAt||'')!==(i.updatedAt||''))throw new Error('검사 정보가 변경되었습니다. 다시 열어 주세요.');
  if((i.date&&!validDate(i.date))||(i.interpretationDate&&!validDate(i.interpretationDate))||(i.scheduledDate&&!validDate(i.scheduledDate)))throw new Error('날짜를 확인해 주세요.');
  if(i.date&&i.interpretationDate&&i.interpretationDate<i.date)throw new Error('해석일은 실시일보다 빠를 수 없습니다.');
  const row=projectives.find(r=>r.id===entry.id)!;const d=row.data;
  const data={...d,examDate:i.date||'',scheduledDate:i.scheduledDate??d.scheduledDate??'',interpretationDate:i.interpretationDate||'',version:(d.version||0)+1,...(entry.source==='rorschach'?{recordsVersion:(d.recordsVersion||0)+1}:{})};
  const saved=await supabaseAdminRequest('/rest/v1/counseling_requests?id=eq.'+row.id+'&data->>version='+(d.version===undefined?'is.null':'eq.'+d.version),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({data})});if(!(await saved.json()).length)throw new Error('검사 내용이 변경되었습니다. 다시 시도해 주세요.');
 }else{
  if(entry.chargeId){const charge=await getOperation(entry.chargeId);if(!charge.data.archived)throw Error('연결된 수납 항목을 먼저 취소해 주세요. 결제 이력은 보존됩니다.')}
  if(entry.source==='slot'&&c.data.assessments.some((a:any)=>a.orderItems)){
   const list=slots(c.data.assessments)
   await patchClientSnapshot(c,{...c.data,assessments:list})
   c.data.assessments=list
  }
  const record=entry.source==='slot'?c.data.assessments.find((r:any)=>r.id===entry.id):projectives.find(r=>r.id===entry.id)!.data;
  await supabaseAdminRequest('/rest/v1/rpc/delete_aude_assessment',{method:'POST',body:JSON.stringify({target_client:c.id,target_key:entry.key,expected_record:record,cleanup_files:assessmentFiles(entry.source,c.id,entry.id,record)})});
  const reportKey=entry.orderId||entry.id
  if(validId(reportKey)&&!entries.some(e=>e.id!==entry.id&&!e.deletedAt&&e.orderId===reportKey))await supabaseAdminRequest('/rest/v1/aude_report_drafts?client_id=eq.'+c.id+'&report_key=eq.'+reportKey,{method:'DELETE'})
  await cleanupAssessmentFiles(c.id);
 }
 return NextResponse.json({ok:true},{headers:privateHeaders});
 }catch(e){return NextResponse.json({error:error(e)},{status:400,headers:privateHeaders});}
}

