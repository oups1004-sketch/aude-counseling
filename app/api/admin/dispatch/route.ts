import {getOperations} from '../../../lib/operations'
import {admin} from '../../../lib/tat'
import {supabaseAdminRequest} from '../../../lib/supabase'
import {templates} from '../../../admin/alerts/templates'
import {usable,fields} from '../../../admin/alerts/fields'
import {createHmac,randomUUID} from 'node:crypto'
const json=(v:unknown,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store'}})
const fail=(error:string,status=400)=>json({error},status)
async function relay(path:string,body?:unknown,cursor=""){
 const e=process.env,key=e.AUDE_RELAY_SOLAPI_API_KEY?.trim(),secret=e.AUDE_RELAY_SOLAPI_API_SECRET?.trim(),token=e.AUDE_RELAY_TOKEN?.trim()
 if(!key||!secret||!token)throw Error()
 const date=new Date().toISOString(),salt=randomUUID(),sig=createHmac('sha256',secret).update(date+salt).digest('hex')
 return fetch('https://relay.audecounseling.com/v1/office/'+path,{method:body?'POST':'GET',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000),headers:{...(cursor?{'X-Aude-Cursor':cursor}:{}),'Content-Type':'application/json','X-Aude-Relay-Token':token,Authorization:'HMAC-SHA256 apiKey='+key+', date='+date+', salt='+salt+', signature='+sig},body:body?JSON.stringify(body):undefined})
}
export async function GET(req:Request){
 if(!await admin())return fail('로그인이 필요합니다.',401)
 try{
 const path=new URL(req.url).searchParams.get('view')
 if(path==='templates'){
  const {rows,error}=await templates()
  return json({items:Array.from(rows.values()),error})
 }
 if(path==='members'){
 const [res,slots]=await Promise.all([supabaseAdminRequest('/rest/v1/aude_members?select=name,phone,case_no,linked_case,preview&withdrawn_at=is.null&order=created_at.desc&limit=1000'),getOperations(undefined,true).catch(()=>[])])
 if(!res.ok)throw Error()
 const members=await res.json()
 const schedule=new Map<string,string[]>()
 for(const {data} of slots){
  if(data.type!=='aude-appointment'||data.archived||data.status!=='예약'||!data.startAt||!data.clientId)continue
  const times=schedule.get(data.clientId)||[]
  times.push(data.startAt)
  schedule.set(data.clientId,times)
 }
 return json({members:members.map((m:{linked_case?:string})=>({...m,slots:m.linked_case?schedule.get(m.linked_case)?.sort()||[]:[]}))})
 }
 if(path!=='balance'&&path!=='history')return fail('잘못된 요청')
 const cursor=new URL(req.url).searchParams.get('cursor')||''
 if(cursor&&(path!=='history'||!/^[!-~]{1,1024}$/.test(cursor)))return fail('잘못된 페이지')
 const res=await relay(path,undefined,cursor)
 if(!res.ok)return fail(res.status===404?'고정 IP 서버 업데이트 필요':'조회 실패 · '+res.status,502)
 const d=await res.json()
 return json(path==='balance'?{balance:d.balance}:{rows:d.rows,nextKey:d.nextKey})
 }catch{return fail('조회에 실패했습니다.',502)}
}
export async function POST(req:Request){
 if(!await admin()||req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('content-type')!=='application/json')return fail('접근 불가',403)
 try{
 const {mode,to,values,id,text,fallback}=await req.json()
 if(typeof to!=='string'||!/^010\d{8}$/.test(to))return fail('휴대전화 번호를 확인해 주세요.')
 const base={to,from:'07045071330',customFields:{source:'office'}}
 const pfId='KA01PF261222015125790vWiYm6JMt6A'
 let msg:unknown
 if(mode==='ata'){
 const t=(await templates()).rows.get(id)
 if(!t||!usable(t))return fail('승인된 템플릿을 다시 선택해 주세요.')
 const variables:Record<string,string>={}
 for(const k of fields(t)){
 const v=values?.[k]
 if(typeof v!=='string'||!v.trim()||v.length>120||/[\r\n]/.test(v))return fail('입력 항목을 확인해 주세요.')
 variables['#{'+k+'}']=v.trim()
 }
 msg={...base,kakaoOptions:{pfId,templateId:t.templateId,variables,disableSms:fallback!==true}}
 }else{
 if(mode!=='sms'||typeof text!=='string'||!text.trim()||text.length>1000)return fail('내용을 확인해 주세요.')
 msg={...base,text}
 }
 const res=await relay('send',{messages:[msg]})
 if(res.status===429)return fail('중복 또는 과다 요청입니다. 발송 내역을 확인해 주세요.')
 if(!res.ok)return fail('접수 미확인 · '+res.status+' · 재시도 전 발송 내역을 확인해 주세요.',502)
 const d=await res.json()
 if(d.failedMessageList?.length)return fail('접수 실패 · '+d.failedMessageList[0].statusCode)
 if(!d.groupInfo?.groupId)throw Error()
 return json({accepted:true})
 }catch{return fail('접수 여부 미확인 · 재시도 전 발송 내역을 확인해 주세요.',502)}
}
