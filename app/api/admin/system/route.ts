import {admin,privateHeaders,validId} from '../../../lib/tat'
import {getOperations} from '../../../lib/operations'
import {supabaseAdminRequest} from '../../../lib/supabase'
import {readMeetConnection} from '../../../lib/google-meet'
import {payappHealth} from '../../../lib/payapp'
import {relay} from '../../../lib/office-relay'

const ttl:Record<string,number>={vercel:300,db:300,server:30,google:300,pay:300,sms:600}
type Result={label:string,time:number,detail?:string}
const cache=new Map<string,Promise<Result>>()
async function probe(id:string){
 const env=process.env
 if(id==='db'){
  await supabaseAdminRequest('/rest/v1/counseling_requests?select=id&limit=0',{signal:AbortSignal.timeout(5000)})
  return {label:'DB 연결됨'}
 }
 if(id==='google'){
  const c=await readMeetConnection()
  return {label:c?.config.refreshToken?'계정 연결됨':c?'인증 필요':'미연결'}
 }
 if(id==='pay'){
  const h=await payappHealth()
  if(!h.ready)throw Error()
  return {label:h.live&&h.enabled?'결제 활성':'결제 비활성',detail:h.cancelSupported?'취소 지원':'취소 확인 필요'}
 }
 if(id==='sms'){
  const r=await relay('balance')
  if(!r.ok)throw Error()
  const {balanceOnly,deposit}=await r.json()
  if(!Number.isFinite(balanceOnly)||!Number.isFinite(deposit))throw Error()
  return {label:Math.round(balanceOnly+deposit).toLocaleString('ko-KR')+'원'}
 }
 if(id==='server'){
  const url=env.AUDE_METRICS_URL,token=env.AUDE_METRICS_TOKEN
  if(!url||!token)return {label:'지표 미연결'}
  if(new URL(url).origin!=='https://relay.audecounseling.com')throw Error()
  const r=await fetch(url,{headers:{Authorization:'Bearer '+token},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(4000)})
  if(!r.ok)throw Error()
  const {cpu,memory,disk}=await r.json()
  if(![cpu,memory,disk].every(n=>Number.isFinite(n)&&n>=0&&n<=100))throw Error()
  return {label:'CPU '+Math.round(cpu)+'%',detail:'메모리 '+Math.round(memory)+'% · 디스크 '+Math.round(disk)+'%'}
 }
 if(!env.VERCEL_TOKEN||!env.VERCEL_PROJECT_ID)return {label:'배포 조회 미연결'}
 const params=new URLSearchParams({projectId:env.VERCEL_PROJECT_ID,target:'production',limit:'1'})
 if(env.VERCEL_TEAM_ID)params.set('teamId',env.VERCEL_TEAM_ID)
 const res=await fetch('https://api.vercel.com/v7/deployments?'+params,{headers:{Authorization:'Bearer '+env.VERCEL_TOKEN},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5000)})
 if(!res.ok)throw Error()
 const d=(await res.json()).deployments?.[0]
 if(!d?.state||!d.created)throw Error()
 return {label:d.state==='READY'?'배포 완료':String(d.state),detail:new Date(d.created).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}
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
  if(Date.now()-value.time<1000*(q.has('refresh')||value.label==='확인 불가'?15:ttl[id]))return json(value)
  if(cache.get(id)!==previous)return json(await cache.get(id))
 }
 const task=probe(id).then(data=>({...data,time:Date.now()})).catch(()=>({label:'확인 불가',time:Date.now()}))
 cache.set(id,task)
 return json(await task)
}
