import {admin,privateHeaders,validId} from '../../../lib/tat'
import {getOperations} from '../../../lib/operations'
import {supabaseAdminRequest} from '../../../lib/supabase'
import {checkMeetConnection} from '../../../lib/google-meet'
import {payappHealth} from '../../../lib/payapp'
import {relay} from '../../../lib/office-relay'
import {summarizeSystem} from '../../../lib/system-summary'
import {officePhone} from '../../../office-contact'

const ttl:Record<string,number>={vercel:300,db:300,server:30,google:300,pay:300,history:300,sms:600,summary:60,phone:300,usage:300}
type Result={label:string,time:number,detail?:string;state?:'ok'|'warn'|'unknown'|'error'; balance?:number;metrics?:{cpu:number;memory:number;disk:number};services?:Record<string,boolean>;usage?:{name:string;used:number;limit?:number;unit:string}[];summary?:ReturnType<typeof summarizeSystem>;phone?:string;connected?:boolean;waiting?:boolean;monitoring?:'unconfigured'|'failed'|'partial';quotaBasis?:string}
const cache=new Map<string,Promise<Result>>()
const bytes=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:undefined
const limit=(s?:string)=>s&&Number.isFinite(Number(s))&&Number(s)>0?Number(s):undefined
// Verified on 2027-01-02: this specific project is the only project in its Free organization.
// Reference quota, not a live billing lookup. Explicit environment overrides take precedence.
const freeQuotaReference=()=>{
 try{return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL||'').hostname==='dgojwpkctkoqdvsdtktn.supabase.co'&&(!process.env.AUDE_SUPABASE_PLAN||process.env.AUDE_SUPABASE_PLAN==='free')}catch{return false}
}
let metricReading: {until:number;task:Promise<any>}|undefined
async function readMetrics(){
 const url=process.env.AUDE_METRICS_URL,token=process.env.AUDE_METRICS_TOKEN
 if(!url||!token)return undefined
 if(token.length<32)throw Error('수집 인증 토큰 확인')
 if(new URL(url).origin!=='https://relay.audecounseling.com')throw Error('수집 주소 확인')
 const r=await fetch(url,{headers:{Authorization:'Bearer '+token},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(9000)})
 if(r.status===404)throw Error('수집기 경로 없음')
 if(r.status===401||r.status===403)throw Error('수집 인증 확인')
 if(!r.ok)throw Error('수집기 응답 실패')
 return await r.json()
}
function metrics(){
 if(!metricReading||Date.now()>=metricReading.until)metricReading={until:Date.now()+15000,task:readMetrics()}
 return metricReading.task
}
async function probe(id:string):Promise<Omit<Result,'time'>>{
 const env=process.env
 if(id==='summary')return {label:'집계 완료',state:'ok',summary:summarizeSystem(await getOperations())}
 if(id==='phone')return {label:'홈페이지 등록 번호',phone:officePhone,state:'unknown'}
 if(id==='usage'){
  if(env.VERCEL_TOKEN&&env.VERCEL_TEAM_ID){
   const now=new Date(),month=now.toISOString().slice(0,7)
   const params=new URLSearchParams({teamId:env.VERCEL_TEAM_ID,from:month+'-01T00:00:00Z',to:now.toISOString()})
   const res=await fetch('https://api.vercel.com/v1/billing/charges?'+params,{headers:{Authorization:'Bearer '+env.VERCEL_TOKEN},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)})
   if(!res.ok)return {label:'사용량 조회 실패',state:'unknown',monitoring:'failed',detail:res.status===401||res.status===403?'청구 API 권한 확인':res.status===404?'팀 ID 확인':'청구 API 응답 실패'}
   const body=await res.text()
   if(body.length>2_000_000)throw Error()
   const rows=body.split('\n').filter(Boolean).map(line=>JSON.parse(line))
   const usage=[['Fast Data Transfer','데이터 전송량',env.AUDE_VERCEL_TRANSFER_LIMIT],['Fluid Active CPU','함수 CPU',env.AUDE_VERCEL_CPU_LIMIT],['Edge Requests','요청량',env.AUDE_VERCEL_REQUEST_LIMIT]].flatMap(([service,name,cap])=>{
    const found=rows.filter(r=>r.ServiceName===service&&r.ChargeCategory==='Usage'&&String(r.ChargePeriodStart||'').slice(0,7)===month)
    const unit=found[0]?.ConsumedUnit
    if(!found.length||typeof unit!=='string'||unit.length>24||found.some(r=>r.ConsumedUnit!==unit||r.ConsumedQuantity===null||r.ConsumedQuantity===''||bytes(Number(r.ConsumedQuantity))===undefined))return []
    return [{name:name!,unit,used:found.reduce((n,r)=>n+Number(r.ConsumedQuantity),0),limit:limit(cap)}]
   })
   return {label:usage.length?'팀 사용량 조회':'사용량 미확인',state:usage.length?'ok':'unknown',monitoring:usage.length<3?'partial':undefined,usage}
  }
  const m=await metrics().catch(()=>undefined)
  if(!m?.vercelUsage)return {label:'사용량 미설정',state:'unknown',monitoring:'unconfigured',detail:!env.VERCEL_TOKEN?'API 토큰 필요':'팀 ID 필요'}
  const usage=(['transfer','compute','requests'] as const).flatMap((key,i)=>{
   const row=m.vercelUsage[key],used=bytes(row?.used),cap=bytes(row?.limit)
   return used!==undefined&&typeof row.unit==='string'&&row.unit.length<=12?[{name:['데이터 전송량','함수 CPU','요청량'][i],used,limit:cap&&cap>0?cap:undefined,unit:row.unit}]:[]
  })
  return {label:usage.length?'사용량 조회':'사용량 미설정',state:usage.length?'ok':'unknown',monitoring:usage.length<3?'partial':undefined,usage}
 }
 if(id==='db'){
  await supabaseAdminRequest('/rest/v1/counseling_requests?select=id&limit=0',{signal:AbortSignal.timeout(5000)})
  let usage:Result['usage']
  let quotaBasis:string|undefined
  const free=freeQuotaReference(),dbLimit=limit(env.AUDE_DB_LIMIT_BYTES),storageLimit=limit(env.AUDE_STORAGE_LIMIT_BYTES)
  if(free&&(!dbLimit||!storageLimit))quotaBasis='Free 요금제 기준 (2027-01-02 확인)'
  try{
   const r=await supabaseAdminRequest('/rest/v1/rpc/aude_system_storage_usage',{method:'POST',body:'{}',signal:AbortSignal.timeout(5000)})
   const d=await r.json()
   if(bytes(d.databaseBytes)!==undefined&&bytes(d.storageBytes)!==undefined)usage=[
    {name:'데이터베이스',used:d.databaseBytes,limit:dbLimit??(free?500_000_000:undefined),unit:'B'},
    {name:'스토리지',used:d.storageBytes,limit:storageLimit??(free?1_000_000_000:undefined),unit:'B'}]
  }catch{}
  return {label:'DB 연결됨',state:'ok',usage,quotaBasis,monitoring:!usage?'failed':usage.some(u=>!u.limit)?'partial':undefined}
 }
 if(id==='google'){
  const c=await checkMeetConnection()
  if(!c.configured||!c.connected)return {label:c.configured?'계정 승인 필요':'계정 설정 필요',state:'unknown',waiting:true,monitoring:'unconfigured',connected:false}
  return {label:'계정 인증 정상',state:'ok',connected:true}
 }
 if(id==='pay'){
  if(!env.AUDE_PAYAPP_RELAY_URL||!env.AUDE_PAYAPP_RELAY_TOKEN)return {label:'결제 릴레이 설정 필요',state:'unknown'}
  const h=await payappHealth()
  if(!h.ready)return {label:'릴레이 확인 필요',state:'warn'}
  return {label:h.live&&h.enabled?'결제 활성':'결제 비활성',state:h.live&&h.enabled&&h.cancelSupported?'ok':'warn',detail:h.cancelSupported?'취소 지원':'취소 확인 필요'}
 }
 if(id==='history'){
  const r=await relay('history')
  if(!r.ok)throw Error()
  const {rows}=await r.json()
  if(!Array.isArray(rows))throw Error()
  const code=String(rows[0]?.code||'')
  const label=!rows.length?'발송 내역 없음':code==='4000'?'최근 발송 완료':code==='2000'?'발송 대기':code==='3000'?'발송 중':/^[123]\d{3}$/.test(code)?'최근 발송 실패':'결과 미확인'
  return {label,state:label==='최근 발송 실패'?'warn':code==='4000'?'ok':'unknown'}
 }
 if(id==='sms'){
  if(!env.AUDE_RELAY_SOLAPI_API_KEY?.trim()||!env.AUDE_RELAY_SOLAPI_API_SECRET?.trim()||!env.AUDE_RELAY_TOKEN?.trim())return {label:'문자 릴레이 설정 필요',state:'unknown'}
  const r=await relay('balance')
  if(!r.ok)return {label:r.status===401||r.status===403?'문자 릴레이 인증 확인':'잔액 조회 실패',state:'warn'}
  const {balanceOnly,deposit}=await r.json()
  if(!Number.isFinite(balanceOnly)||!Number.isFinite(deposit))throw Error()
  const balance=Math.round(balanceOnly+deposit)
  return {label:balance<=(limit(env.AUDE_SMS_LOW_BALANCE)??5000)?'잔액 부족':'잔액 확인',balance,state:balance<=(limit(env.AUDE_SMS_LOW_BALANCE)??5000)?'warn':'ok'}
 }
 if(id==='server'){
  let m
  try{m=await metrics()}catch(e){const message=e instanceof Error?e.message:'';return {label:'지표 조회 실패',state:'unknown',monitoring:'failed',detail:['수집 인증 토큰 확인','수집 주소 확인','수집기 경로 없음','수집 인증 확인','수집기 응답 실패'].includes(message)?message:'수집기 응답 실패'}}
  if(!m)return {label:'자원 수집 미설정',state:'unknown',monitoring:'unconfigured',detail:!env.AUDE_METRICS_URL?'수집 주소 필요':'수집 인증 토큰 필요'}
  const {cpu,memory,disk}=m
  if(![cpu,memory,disk].every(n=>Number.isFinite(n)&&n>=0&&n<=100))return {label:'지표 조회 실패',state:'unknown',monitoring:'failed'}
  const services=Object.fromEntries(['aude-relay','aude-payapp','caddy'].flatMap(k=>typeof m.services?.[k]==='boolean'?[[k,m.services[k]]]:[]))
  return {label:Object.values(services).includes(false)?'서비스 중단':[cpu,memory,disk].some(n=>n>=90)?'사용량 주의':'서버 응답',state:Object.values(services).includes(false)?'error':[cpu,memory,disk].some(n=>n>=90)?'warn':Object.keys(services).length===3?'ok':'unknown',monitoring:Object.keys(services).length===3?undefined:'partial',metrics:{cpu,memory,disk},services}
 }
 if(!env.VERCEL_TOKEN||!env.VERCEL_PROJECT_ID)return {label:env.VERCEL_ENV==='production'?'운영 배포 응답':'배포 조회 미연결',state:env.VERCEL_ENV==='production'?'ok':'unknown',detail:!env.VERCEL_TOKEN?'배포 API 토큰 필요':'배포 프로젝트 ID 필요',monitoring:'unconfigured'}
 const params=new URLSearchParams({projectId:env.VERCEL_PROJECT_ID,target:'production',limit:'1'})
 if(env.VERCEL_TEAM_ID)params.set('teamId',env.VERCEL_TEAM_ID)
 const res=await fetch('https://api.vercel.com/v7/deployments?'+params,{headers:{Authorization:'Bearer '+env.VERCEL_TOKEN},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5000)}).catch(()=>undefined)
 if(!res?.ok)return {label:'운영 배포 응답',state:env.VERCEL_ENV==='production'?'ok':'unknown',monitoring:'failed',detail:'배포 이력 조회 실패'}
 const d=(await res.json().catch(()=>undefined))?.deployments?.[0]
 if(!d?.state||!d.created)return {label:'배포 이력 미확인',state:env.VERCEL_ENV==='production'?'ok':'unknown',monitoring:'partial'}
 return {label:d.state==='READY'?'배포 완료':String(d.state),state:d.state==='READY'?'ok':'warn',detail:new Date(d.created).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}
}
export async function GET(req:Request){
 const json=(body:unknown,status=200)=>Response.json(body,{status,headers:privateHeaders})
 if(!await admin())return json({},401)
 const q=new URL(req.url).searchParams,id=q.get('id')||''
 if(id==='exam'){
  const client=q.get('client')||''
  if(!validId(client))return json({},400)
  const rows=await getOperations(client,true)
  return json(rows.flatMap(({data:d})=>d.clientId===client&&!d.archived&&d.status==='예약'&&
   ['투사검사 실시','검사 실시'].includes(String(d.kind))&&d.meet&&/^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(d.meet)&&
   Date.parse(d.startAt!)+(d.duration||60)*60000>Date.now()?[{url:d.meet,start:d.startAt}]:[]))
 }
 if(!Object.hasOwn(ttl,id))return json({},400)
 const previous=cache.get(id)
 if(previous){
  const value=await previous
  if(Date.now()-value.time<1000*(q.has('refresh')||value.state==='error'||value.monitoring==='failed'?15:ttl[id]))return json(value)
  if(cache.get(id)!==previous)return json(await cache.get(id))
 }
 const task=probe(id).then(data=>({...data,time:Date.now()})).catch(()=>({label:'조회 실패',state:id==='usage'||id==='server'?'unknown' as const:'error' as const,monitoring:id==='usage'||id==='server'?'failed' as const:undefined,time:Date.now()}))
 cache.set(id,task)
 return json(await task)
}

