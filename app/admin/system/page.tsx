'use client'
import {useEffect,useRef,useState,type ReactNode} from 'react'
import {CheckCircle2,AlertCircle,RefreshCw,Video,Server,Database,MessageSquare,CreditCard,ChevronDown,Triangle} from 'lucide-react'
import SettingsTabs from '../settings/SettingsTabs'
import type {summarizeSystem} from '../../lib/system-summary'
import './system.css'
type Usage={name:string;used:number;limit?:number;unit:string}
type Reading={waiting?:boolean;time:number;label:string;state?:'ok'|'warn'|'unknown'|'error';detail?:string;balance?:number;metrics?:{cpu:number;memory:number;disk:number};services?:Record<string,boolean>;usage?:Usage[];summary?:ReturnType<typeof summarizeSystem>}
const core=['summary','pay','google','sms','db','vercel']
const extra=['server','usage']
const money=(v:number)=>v.toLocaleString('ko-KR')
const fmt=(v:number,unit:string)=>unit==='B'?v>=1e9?(v/1e9).toFixed(2)+' GB':(v/1e6).toFixed(1)+' MB':v.toLocaleString('ko-KR',{maximumFractionDigits:2})+' '+unit
const time=(v:number)=>new Date(v).toLocaleTimeString('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit'})
const states={ok:'정상',warn:'주의',error:'조회 실패',unknown:'미확인'}
function Dot({state}:{state?:Reading['state']}){const name=states[state||'unknown'];return <i className="sysDot" data-state={state||'unknown'} role="img" title={name} aria-label={name}/>}
function Item({icon,name,r,value,children,onOpen}:{icon:ReactNode;name:string;r?:Reading;value:ReactNode;children:ReactNode;onOpen?:()=>void}){
 return <details className="auHealthRow" onToggle={e=>{if(e.currentTarget.open)onOpen?.()}}>
 <summary><span className="sysIcon">{icon}</span><strong>{name}</strong><Dot state={r?.state}/><span className="auValue">{value}</span><ChevronDown size={16}/></summary>
 <div className="auInfo">{children}{r&&<time>{time(r.time)}</time>}</div></details>
}
function Gauge({label,value}:{label:string;value:number}){return <div className="sysGauge"><div className="sysRing" style={{background:'conic-gradient('+(value>=90?'#e87537':'#3182f6')+' '+value+'%, #eef1f5 0)'}}><strong>{Math.round(value)}%</strong></div><small>{label}</small></div>}
function UsageRows({usage}:{usage?:Usage[]}){return usage?.length?<>{usage.map(u=>{const percent=u.limit?Math.round(u.used/u.limit*100):undefined;return <div className="sysUsage" key={u.name}><div><span>{u.name}</span><b>{fmt(u.used,u.unit)}{percent!==undefined?' · '+percent+'%':''}</b></div>{percent!==undefined&&<div className="sysTrack"><i style={{width:Math.min(percent,100)+'%'}}/></div>}</div>})}</>:<small>사용량 조회 연결 필요</small>}
export default function SystemPage(){
 const [clock,tick]=useState(0)
 const [data,set]=useState<Record<string,Reading>>({}),[loading,wait]=useState(false),[details,setDetails]=useState(false),[extraLoading,setExtraLoading]=useState(false)
 const controllers=useRef(new Map<string,AbortController>())
 async function refresh(ids:string[],manual=false){
  const key=ids===core?'core':ids===extra?'extra':'history'
  if(controllers.current.has(key))return
  const c=new AbortController();controllers.current.set(key,c);if(key==='core')wait(true);if(key==='extra')setExtraLoading(true)
  await Promise.all(ids.map(async id=>{
   try{
    const r=await fetch('/api/admin/system?id='+id+(manual?'&refresh=1':''),{cache:'no-store',signal:AbortSignal.any([c.signal,AbortSignal.timeout(20000)])})
    if(!r.ok)throw Error()
    const reading=await r.json()
    if(!c.signal.aborted)set(old=>({...old,[id]:reading}))
   }catch{if(!c.signal.aborted)set(old=>({...old,[id]:{label:'확인 불가',state:'error',time:Date.now()}}))}
  }))
  if(controllers.current.get(key)===c){controllers.current.delete(key);if(key==='core')wait(false);if(key==='extra')setExtraLoading(false)}
 }
 useEffect(()=>{void refresh(core);const timer=setInterval(()=>tick(Date.now()),30000);return()=>{clearInterval(timer);controllers.current.forEach(c=>c.abort());controllers.current.clear()}},[])
 const stats=data.summary?.summary,p=stats?.pay,m=stats?.meet
 const server=data.server
 const pay=data.pay&&p?.uncertain&&data.pay.state==='ok'?{...data.pay,state:'warn' as const}:data.pay
 const meet=data.google&&m?.missing?{...data.google,state:'warn' as const}:data.google
 const sms=data.sms&&data.history?.state==='warn'?{...data.sms,state:'warn' as const}:data.sms
 const checks=[data.summary,pay,sms,data.db,data.vercel,...(meet?.waiting&&!m?.missing?[]:[meet])]
 const stopped=Object.values(server?.services||{}).includes(false)
 const issue=checks.some(r=>r?.state==='warn')||server?.state==='warn'||[data.db,data.usage].some(r=>r?.usage?.some(u=>u.limit&&u.used>=u.limit*.9))
 const pending=loading||checks.some(r=>!r)
 const stamp=Math.min(...checks.flatMap(r=>r?[r.time]:[]))
 const stale=clock-stamp>600000
 const unknown=checks.some(r=>r?.state==='error'||r?.state==='unknown')
 const ready=!pending&&!stopped&&!issue&&!unknown&&!stale
 const label=pending?'확인 중':stopped?'서버 서비스 중단':stale?'새로고침 필요':issue?'확인 필요':unknown?'일부 조회 불가':'핵심 연결 정상'
 return <main className="sysPage">
 <SettingsTabs system><button className="sysRefresh" aria-label="새로고침" title={Number.isFinite(stamp)?'조회 기준 '+time(stamp):'새로고침'} disabled={loading||extraLoading} onClick={()=>{void refresh(core,true);if(details)void refresh(extra,true);if(data.history)void refresh(['history'],true)}}><RefreshCw size={18} className={loading||extraLoading?'sysSpin':''}/></button></SettingsTabs>
 <div className="auHealth" data-tone={ready?'ok':stopped?'error':pending?'wait':'warn'} role="status">{ready?<CheckCircle2/>:pending?<RefreshCw/>:<AlertCircle/>}{label}</div>
 <Item icon={<CreditCard/>} name="PayApp" r={pay} value={pay?.state==='warn'||pay?.state==='error'||pay?.state==='unknown'?(p?.uncertain?'결제 확인 '+p.uncertain+'건':pay.detail==='취소 확인 필요'?'환불 확인':pay.label):p?'대기 '+p.pending+'건 · '+money(p.amount)+'원':data.summary?'집계 실패':'…'}>
 <span>{data.pay?.label} {data.pay?.detail}</span>{p&&<span>대기 {p.pending}건 · {money(p.amount)}원</span>}{!!p?.uncertain&&<a href="/admin/finance">결제 확인 {p.uncertain}건</a>}
 </Item>
 <Item icon={<MessageSquare/>} name="SOLAPI" r={sms} value={sms?.balance!==undefined?(sms.balance!==undefined&&sms.label==='잔액 부족'?'잔액 부족 · ':'')+money(sms.balance)+'원':sms?.label||'…'} onOpen={()=>void refresh(['history'])}>
 <span>{data.history?.label||'발송 결과 조회 중'}</span><a href="https://console.solapi.com/balance" target="_blank" rel="noreferrer">충전</a>{data.history?.state==='warn'&&<a href="/admin/alerts">발송 내역</a>}
 </Item>
 <Item icon={<Video/>} name="Google Meet" r={meet} value={m?.missing?'미생성 '+m.missing+'건':meet?.waiting?'연결 대기':meet?.state==='error'||meet?.state==='warn'?meet.label:m?'예정 '+m.planned+'건':data.summary?'집계 실패':'…'}>
 <span>{meet?.label}</span>{m&&<span>오늘 {m.today}건 · 링크 {m.ready}/{m.planned}{m.unknown?' · 미분류 '+m.unknown+'건':''}</span>}<a href="/admin/meet">계정 설정</a>{!!m?.missing&&<a href="/admin/calendar">일정 확인</a>}
 </Item>
 <Item icon={<Triangle/>} name="Vercel" r={data.vercel} value={data.vercel?.label||'…'}>
 <span>{data.vercel?.detail||data.vercel?.label}</span>
 </Item>
 <Item icon={<Database/>} name="Supabase" r={data.db} value={data.db?.usage?.length?fmt(data.db.usage[0].used,'B'):data.db?.label||'…'}>
 <span>{data.db?.label}</span>
 </Item>
 <button className="sysExpand" aria-expanded={details} onClick={()=>{setDetails(!details);if(!details)void refresh(extra)}}><Server size={19}/><strong>서버 및 사용량</strong>{server&&<Dot state={server.state}/>}<ChevronDown size={17}/></button>
 {details&&<div className="sysDetails">
 <div className="sysDetailsHead"><b>스마일서브</b><small>{server?.label||'조회 중'}</small></div>
 {server?.metrics&&<div className="sysGauges"><Gauge label="CPU" value={server.metrics.cpu}/><Gauge label="메모리" value={server.metrics.memory}/><Gauge label="디스크" value={server.metrics.disk}/></div>}
 <div className="sysServiceList">{['aude-relay','aude-payapp','caddy'].map(k=>{
 const v=server?.services?.[k],responded=k==='aude-relay'?data.sms?.balance!==undefined:k==='aude-payapp'?!!data.pay?.detail:false
 if(v===undefined&&!responded)return null
 return <div key={k}><span>{k}</span><span><Dot state={v===false?'error':'ok'}/>{v===false?'중단':v?'작동 중':'응답 확인'}</span></div>
 })}</div>
 <div className="sysDetailsHead"><b>Vercel</b><small>{data.usage?.usage?.length?'이번 달 · 팀':data.usage?.label||'조회 중'}</small></div>
 {!!data.usage?.usage?.length&&<UsageRows usage={data.usage.usage}/>}
 <div className="sysDetailsHead"><b>Supabase</b></div><UsageRows usage={data.db?.usage}/>
 </div>}
 </main>
}
