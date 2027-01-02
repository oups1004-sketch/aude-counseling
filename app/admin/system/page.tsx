'use client'

import {useEffect,useRef,useState,type ReactNode} from 'react'
import {CheckCircle2,AlertCircle,RefreshCw,Video,Server,Database,MessageSquare,CreditCard,ChevronDown,Triangle,Phone,ArrowUpRight,Info} from 'lucide-react'
import SettingsTabs from '../settings/SettingsTabs'
import type {summarizeSystem} from '../../lib/system-summary'
import {officePhone} from '../../office-contact'
import './system.css'

type Usage={name:string;used:number;limit?:number;unit:string}
type Reading={waiting?:boolean;monitoring?:'unconfigured'|'failed'|'partial';quotaBasis?:string;time:number;label:string;state?:'ok'|'warn'|'unknown'|'error';detail?:string;balance?:number;phone?:string;metrics?:{cpu:number;memory:number;disk:number};services?:Record<string,boolean>;usage?:Usage[];summary?:ReturnType<typeof summarizeSystem>}
const core=['summary','pay','google','sms','db','vercel','server','usage']
const history=['history']
const money=(v:number)=>v.toLocaleString('ko-KR')
const fmt=(v:number,unit:string)=>unit==='B'?v>=1e9?(v/1e9).toFixed(2)+' GB':(v/1e6).toFixed(1)+' MB':v.toLocaleString('ko-KR',{maximumFractionDigits:2})+' '+unit
const time=(v:number)=>new Date(v).toLocaleTimeString('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit'})
const status=(r?:Reading)=>!r?'조회 중':r.state==='ok'?'정상':r.state==='warn'?'확인 필요':r.state==='error'?'조회 실패':r.monitoring==='unconfigured'||r.label.includes('설정 필요')?'미설정':'미확인'
const valueOrDash=(v?:number)=>v===undefined?'—':money(v)
function Dot({state}:{state?:Reading['state']}){return <i className="sysDot" data-state={state||'unknown'} aria-hidden="true"/>}
function Status({r,label}:{r?:Reading;label?:string}){return <span className="sysStatus" data-state={r?.state||'unknown'}><Dot state={r?.state}/>{label||status(r)}</span>}
function Card({icon,title,provider,r,statusLabel,children,staticCard=false}:{icon:ReactNode;title:string;provider:string;r?:Reading;statusLabel?:string;children:ReactNode;staticCard?:boolean}){
 return <section className="sysCard" aria-label={title}>
  <header className="sysCardHead"><span className="sysIcon">{icon}</span><h2 title={provider}>{title}</h2>{!staticCard&&<Status r={r} label={statusLabel}/>}</header>
  {children}
 </section>
}
function Big({value,unit,label,phone=false}:{value:string;unit?:string;label:string;phone?:boolean}){return <div className="sysBig"><span>{label}</span><strong className={phone?'sysPhone':undefined}>{value}{unit&&<small>{unit}</small>}</strong></div>}
function InfraRow({icon,name,sub,statusLabel,r}:{icon:ReactNode;name:string;sub?:ReactNode;statusLabel?:string;r?:Reading}){
 return <div className="sysInfraRow"><span className="sysInfraIcon">{icon}</span><div className="sysInfraText"><b>{name}</b>{sub&&<small>{sub}</small>}</div><Status r={r} label={statusLabel}/></div>
}
function Track({percent,label,warnAtHigh=false}:{percent?:number;label:string;warnAtHigh?:boolean}){
 const actual=percent!==undefined&&Number.isFinite(percent)?Math.max(0,percent):undefined
 return <div className="sysTrack" data-empty={actual===undefined||undefined} data-high={warnAtHigh&&actual!==undefined&&actual>=90||undefined} role={actual===undefined?undefined:'progressbar'} aria-label={actual===undefined?undefined:label} aria-valuemin={actual===undefined?undefined:0} aria-valuemax={actual===undefined?undefined:100} aria-valuenow={actual===undefined?undefined:Math.min(actual,100)} aria-valuetext={actual===undefined?undefined:`${Math.round(actual)}%`}>
  {actual!==undefined&&<i style={{width:Math.min(actual,100)+'%'}}/>}
 </div>
}
function Gauge({label,value}:{label:string;value?:number}){
 const actual=value!==undefined&&Number.isFinite(value)&&value>=0&&value<=100?value:undefined
 return <div className="sysGauge"><div className="sysRing" data-empty={actual===undefined||undefined} style={actual===undefined?undefined:{background:`conic-gradient(${actual>=90?'#e06a45':'#3182f6'} ${actual}%, #eaf0f6 0)`}} role="img" aria-label={label+' '+(actual===undefined?'미수집':Math.round(actual)+'%')}><strong><span>{actual===undefined?'—':<>{Math.round(actual)}<small>%</small></>}</span></strong></div><span>{label}</span></div>
}
function UsageRows({reading,names}:{reading?:Reading;names:string[]}){
 return <div className="sysUsageList">{names.map(name=>{
  const u=reading?.usage?.find(u=>u.name===name),known=u!==undefined&&Number.isFinite(u.used)&&u.used>=0,cap=known&&u.limit!==undefined&&u.limit>0?u.limit:undefined
  const percent=known&&cap?u.used/cap*100:undefined
  return <div className="sysUsage" key={name}><div className="sysUsageTop"><span>{name}</span><b>{known?fmt(u.used,u.unit):'—'}{known&&cap&&<small> / {fmt(cap,u.unit)}</small>}</b></div><Track percent={percent} label={name} warnAtHigh/>{known&&<div className="sysUsageNote">{percent!==undefined?`${Math.round(percent)}%`:'기준량 미설정'}</div>}</div>
 })}</div>
}
export default function SystemPage(){
 const [clock,tick]=useState(0),[expanded,setExpanded]=useState(false)
 const [data,set]=useState<Record<string,Reading>>({}),[loading,wait]=useState(false),[historyLoading,setHistoryLoading]=useState(false)
 const controllers=useRef(new Map<string,AbortController>())
 async function refresh(ids:string[],manual=false){
  const key=ids===core?'core':'history'
  if(controllers.current.has(key))return
  const c=new AbortController();controllers.current.set(key,c);if(key==='core')wait(true);else setHistoryLoading(true)
  await Promise.all(ids.map(async id=>{
   try{
    const r=await fetch('/api/admin/system?id='+id+(manual?'&refresh=1':''),{cache:'no-store',signal:AbortSignal.any([c.signal,AbortSignal.timeout(20000)])})
    if(!r.ok)throw Error()
    const reading=await r.json()
    if(!c.signal.aborted)set(old=>({...old,[id]:reading}))
   }catch{if(!c.signal.aborted)set(old=>({...old,[id]:{label:'조회 실패',state:id==='usage'||id==='server'?'unknown':'error',monitoring:id==='usage'||id==='server'?'failed':undefined,time:Date.now()}}))}
  }))
  if(controllers.current.get(key)===c){controllers.current.delete(key);if(key==='core')wait(false);else setHistoryLoading(false);tick(Date.now())}
 }
 useEffect(()=>{void refresh(core);const timer=setInterval(()=>tick(Date.now()),30000);return()=>{clearInterval(timer);controllers.current.forEach(c=>c.abort());controllers.current.clear()}},[])
 const stats=data.summary?.summary,p=stats?.pay,m=stats?.meet,server=data.server
 const pay=data.pay&&p?.uncertain&&data.pay.state==='ok'?{...data.pay,state:'warn' as const}:data.pay
 const meet=data.google&&m?.missing?{...data.google,state:'warn' as const}:data.google
 const sms=data.sms&&data.history?.state==='warn'?{...data.sms,state:'warn' as const}:data.sms
 const essential=[data.summary,pay,sms,data.db,data.vercel,...(data.google?.waiting&&!m?.missing?[]:[meet])]
 const stopped=Object.entries(server?.services||{}).filter(([,v])=>v===false).map(([name])=>name)
 const serviceNames:Record<string,string>={'aude-relay':'문자 릴레이','aude-payapp':'결제 릴레이',caddy:'Caddy'}
 const serverRisk=server?.metrics?([['CPU',server.metrics.cpu],['RAM',server.metrics.memory],['디스크',server.metrics.disk]] as const).filter(([,v])=>v>=90):[]
 const usageRisk=[data.db,data.usage].flatMap(r=>r?.usage?.filter(u=>u.limit&&u.used>=u.limit*.9)||[])
 const risks=[...stopped.map(n=>serviceNames[n]+' 중단'),...serverRisk.map(([n,v])=>n+' '+Math.round(v)+'%'),...usageRisk.map(u=>u.name+' '+Math.round(u.used/u.limit!*100)+'%')]
 const pending=loading||essential.some(r=>!r)||!server||!data.usage
 const stamp=Math.min(...essential.flatMap(r=>r?[r.time]:[]))
 const stale=clock-stamp>600000
 const failed=essential.some(r=>r?.state==='error')
 const issue=essential.some(r=>r?.state==='warn')||!!risks.length
 const ready=!pending&&!issue&&!failed&&!stale&&essential.every(r=>r?.state==='ok')
 const label=stopped.length?'서비스 중단 확인':pending?'시스템 확인 중':issue?'확인이 필요한 항목이 있어요':failed?'일부 서비스 조회 실패':stale?'새로고침 필요':ready?'주요 서비스 정상':'일부 서비스 미확인'
 const relaysResponded=data.sms?.balance!==undefined&&!!data.pay?.detail
 const serverStatus=stopped.length?{...server!,state:'error' as const}:serverRisk.length?{...server!,state:'warn' as const}:server?.state==='ok'?server:relaysResponded?{...server!,state:'ok' as const}:server
 const serverLabel=stopped.length?'서비스 중단':serverRisk.length?'사용량 주의':server?.state==='ok'?'정상':relaysResponded?'릴레이 응답':server?.monitoring==='failed'?'지표 조회 실패':server?'미확인':'조회 중'
 const dbUsage=data.db?.usage,dbSub=dbUsage?.length?dbUsage.map(u=>(u.name==='데이터베이스'?'DB':'저장소')+' '+fmt(u.used,u.unit)).join(' · '):data.db?.monitoring==='failed'?'용량 조회 실패':undefined
 const monitorMissing=server?.monitoring||data.vercel?.monitoring||data.usage?.monitoring||data.db?.monitoring
 return <main className="sysPage">
  <SettingsTabs system><button className="sysRefresh" aria-label="새로고침" title={Number.isFinite(stamp)?'조회 기준 '+time(stamp):'새로고침'} disabled={loading||historyLoading} onClick={()=>{void refresh(core,true);if(data.history)void refresh(history,true)}}><RefreshCw size={18} className={loading||historyLoading?'sysSpin':''}/></button></SettingsTabs>
  <div className="sysHealth" data-tone={ready?'ok':stopped.length?'error':pending?'wait':issue||failed||stale?'warn':'neutral'} role="status"><span className="sysHealthIcon">{ready?<CheckCircle2/>:pending?<RefreshCw className="sysSpin"/>:<AlertCircle/>}</span><div><strong>{label}</strong>{!!risks.length&&<div className="sysHealthRisk">{risks.join(' · ')}</div>}</div></div>
  <div className="sysGrid">
   <Card title="결제" provider="PayApp" icon={<CreditCard/>} r={pay}>
    <Big label="결제 대기" value={valueOrDash(p?.pending)} unit={p?'건':undefined}/>
    <div className="sysCardFoot"><span className="sysAmount">{p?money(p.amount)+'원':'금액 미확인'}</span>{!!p?.uncertain&&<a className="sysAction sysWarn" href="/admin/finance">확인 {p.uncertain}건 <ArrowUpRight size={13}/></a>}</div>
    {(data.pay?.state!=='ok'&&data.pay||data.pay?.detail==='취소 확인 필요')&&<div className="sysNotice">{data.pay?.detail==='취소 확인 필요'?'환불 확인 필요':data.pay?.label}</div>}
   </Card>
   <Card title="화상 상담" provider="Google Meet" icon={<Video/>} r={meet} statusLabel={data.google?.waiting&&!m?.missing?'미연결':undefined}>
    <Big label="예정 회의" value={valueOrDash(m?.planned)} unit={m?'건':undefined}/>
    <div className="sysCardFoot">
      {m&&m.planned>0?<span className="sysAmount">링크 {m.ready}/{m.planned}건</span>:<span/>}
      <a className="sysAction" href="/admin/meet">{data.google?.waiting?'계정 연결':'계정 설정'} <ArrowUpRight size={13}/></a>
    </div>
    {m&&m.planned>0&&<Track percent={m.ready/m.planned*100} label="Meet 링크 준비율"/>}
    {!!m?.missing&&<a className="sysNotice sysWarn" href="/admin/calendar">미생성 {m.missing}건 · 일정 확인</a>}
    {!!m?.unknown&&<div className="sysNote">미분류 {m.unknown}건</div>}
   </Card>
   <Card title="메시지" provider="SOLAPI" icon={<MessageSquare/>} r={sms}>
    <Big label="사용 가능 잔액" value={valueOrDash(sms?.balance)} unit={sms?.balance!==undefined?'원':undefined}/>
    <div className="sysCardFoot"><a className="sysAction" href="https://console.solapi.com/balance" target="_blank" rel="noreferrer">충전하기 <ArrowUpRight size={13}/></a>
    <details className="sysDisclosure" onToggle={e=>{if(e.currentTarget.open)void refresh(history)}}><summary>발송 상태 <ChevronDown size={13}/></summary><div className="sysNote">{data.history?.label||'조회 중'} {data.history?.state==='warn'&&<a className="sysAction" href="/admin/alerts">발송 내역</a>}</div></details></div>
    {sms?.state==='warn'&&<div className="sysNotice">{data.history?.state==='warn'?data.history.label:sms.label}</div>}
   </Card>
   <Card title="대표전화" provider="제로콜" icon={<Phone/>} staticCard>
    <Big label="제로콜" value={officePhone} phone/>
    <div className="sysCardFoot" aria-hidden="true"/>
   </Card>
  </div>
  <section className="sysInfra" aria-label="서버 및 인프라">
   <h2>서버 및 인프라</h2>
   <div className="sysInfraList">
    <InfraRow icon={<Server/>} name="스마일서브" r={serverStatus} statusLabel={serverLabel}/>
    <InfraRow icon={<Triangle/>} name="Vercel" r={data.vercel} statusLabel={data.vercel?.state==='ok'?(data.vercel.monitoring?'운영 응답':'정상'):undefined}/>
    <InfraRow icon={<Database/>} name="Supabase" r={data.db} sub={dbSub}/>
   </div>
   <button type="button" className="sysExpand" aria-expanded={expanded} aria-controls="sys-infra-detail" onClick={()=>setExpanded(!expanded)}><span>상세 사용량</span><ChevronDown size={16}/></button>
   {expanded&&<div id="sys-infra-detail" className="sysDetails">
    <section className="sysDetail"><div className="sysDetailHead"><h3>스마일서브</h3><span className="sysNote">{server?.monitoring==='unconfigured'?(server.detail||'수집기 미설정'):server?.monitoring==='failed'?(server.detail||'지표 조회 실패'):server?.monitoring==='partial'?'일부 미수집':null}</span></div>
    <div className="sysGauges"><Gauge label="CPU" value={server?.metrics?.cpu}/><Gauge label="RAM" value={server?.metrics?.memory}/><Gauge label="디스크" value={server?.metrics?.disk}/></div>
    <div className="sysServiceList">{(['aude-relay','aude-payapp','caddy'] as const).map(k=>{
     const v=server?.services?.[k],responded=k==='aude-relay'?data.sms?.balance!==undefined:k==='aude-payapp'?!!data.pay?.detail:false
     return <div key={k}><span>{serviceNames[k]}</span><span><Dot state={v===false?'error':v===true||responded?'ok':'unknown'}/>{v===false?'중단':v===true?'작동 중':responded?'응답 확인':'미수집'}</span></div>
    })}</div></section>
    <section className="sysDetail"><div className="sysDetailHead"><h3>Vercel</h3><span className="sysNote">{data.usage?.monitoring==='unconfigured'?(data.usage.detail||'사용량 미설정'):data.usage?.monitoring==='failed'?(data.usage.detail||'조회 실패'):data.usage?.monitoring==='partial'?'일부 미집계':'이번 달 팀 사용량'}</span></div><UsageRows reading={data.usage} names={['데이터 전송량','함수 CPU','요청량']}/>
    {data.vercel?.monitoring&&!(data.vercel.detail==='배포 API 토큰 필요'&&data.usage?.detail==='API 토큰 필요')&&<div className="sysNote">{data.vercel.detail||'배포 이력 미확인'}</div>}</section>
    <section className="sysDetail"><div className="sysDetailHead"><h3>Supabase</h3>{data.db?.quotaBasis&&<span className="sysNote" title={data.db.quotaBasis}>Free 기준</span>}</div><UsageRows reading={data.db} names={['데이터베이스','스토리지']}/></section>
    {monitorMissing&&<div className="sysMonitorNote"><Info size={14}/> 미설정·미수집은 서비스 장애와 별개예요.</div>}
   </div>}
  </section>
 </main>
}
