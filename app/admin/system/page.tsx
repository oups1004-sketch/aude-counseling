'use client'

import {useEffect,useRef,useState,type ReactNode} from 'react'
import {CheckCircle2,AlertCircle,RefreshCw,Video,Server,Database,MessageSquare,CreditCard,ChevronDown,Triangle,Phone,ArrowUpRight} from 'lucide-react'
import SettingsTabs from '../settings/SettingsTabs'
import type {summarizeSystem} from '../../lib/system-summary'
import './system.css'

type Usage={name:string;used:number;limit?:number;unit:string}
type Reading={waiting?:boolean;time:number;label:string;state?:'ok'|'warn'|'unknown'|'error';detail?:string;balance?:number;phone?:string;metrics?:{cpu:number;memory:number;disk:number};services?:Record<string,boolean>;usage?:Usage[];summary?:ReturnType<typeof summarizeSystem>}
const core=['summary','pay','google','sms','phone','db','vercel','server','usage']
const history=['history']
const money=(v:number)=>v.toLocaleString('ko-KR')
const fmt=(v:number,unit:string)=>unit==='B'?v>=1e9?(v/1e9).toFixed(2)+' GB':(v/1e6).toFixed(1)+' MB':v.toLocaleString('ko-KR',{maximumFractionDigits:2})+' '+unit
const time=(v:number)=>new Date(v).toLocaleTimeString('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit'})
const status=(r?:Reading)=>!r?'조회 중':r.state==='ok'?'정상':r.state==='warn'?'확인 필요':r.state==='error'?'조회 실패':'연결 대기'
const valueOrDash=(v?:number)=>v===undefined?'—':money(v)

function Dot({state}:{state?:Reading['state']}){return <i className="sysDot" data-state={state||'unknown'} aria-hidden="true"/>}
function Status({r,label}:{r?:Reading;label?:string}){return <span className="sysStatus" data-state={r?.state||'unknown'}><Dot state={r?.state}/>{label||status(r)}</span>}
function Card({icon,title,r,statusLabel,children,wide=false}:{icon:ReactNode;title:string;r?:Reading;statusLabel?:string;children:ReactNode;wide?:boolean}){
 return <section className={'sysCard'+(wide?' sysWide':'')} aria-label={title}>
  <header className="sysCardHead"><span className="sysIcon">{icon}</span><h2>{title}</h2><Status r={r} label={statusLabel}/></header>
  {children}
 </section>
}
function Big({value,unit,label}:{value:string;unit?:string;label:string}){return <div className="sysBig"><span>{label}</span><strong>{value}{unit&&<small>{unit}</small>}</strong></div>}
function Track({percent,label,warnAtHigh=false}:{percent?:number;label:string;warnAtHigh?:boolean}){
 const actual=percent!==undefined&&Number.isFinite(percent)?Math.max(0,percent):undefined
 return <div className="sysTrack" data-empty={actual===undefined||undefined} data-high={warnAtHigh&&actual!==undefined&&actual>=90||undefined} role={actual===undefined?undefined:'progressbar'} aria-label={actual===undefined?undefined:label} aria-valuemin={actual===undefined?undefined:0} aria-valuemax={actual===undefined?undefined:100} aria-valuenow={actual===undefined?undefined:Math.min(actual,100)} aria-valuetext={actual===undefined?undefined:`${Math.round(actual)}%`}>
  {actual!==undefined&&<i style={{width:Math.min(actual,100)+'%'}}/>}
 </div>
}
function Gauge({label,value}:{label:string;value?:number}){
 const actual=value!==undefined&&Number.isFinite(value)&&value>=0&&value<=100?value:undefined
 return <div className="sysGauge"><div className="sysRing" data-empty={actual===undefined||undefined} style={actual===undefined?undefined:{background:`conic-gradient(${actual>=90?'#e06a45':'#3182f6'} ${actual}%, #eaf0f6 0)`}} role="img" aria-label={label+' '+(actual===undefined?'연결 대기':Math.round(actual)+'%')}><strong><span>{actual===undefined?'—':<>{Math.round(actual)}<small>%</small></>}</span></strong></div><span>{label}</span></div>
}
function UsageRows({reading,names}:{reading?:Reading;names:string[]}){
 return <div className="sysUsageList">{names.map(name=>{
  const u=reading?.usage?.find(u=>u.name===name),known=u!==undefined&&Number.isFinite(u.used)&&u.used>=0,cap=known&&u.limit!==undefined&&u.limit>0?u.limit:undefined
  const percent=known&&cap?u.used/cap*100:undefined
  return <div className="sysUsage" key={name}><div className="sysUsageTop"><span>{name}</span><b>{known?fmt(u.used,u.unit):'—'}{known&&cap&&<small> / {fmt(cap,u.unit)}</small>}</b></div><Track percent={percent} label={name} warnAtHigh/><div className="sysUsageNote">{percent!==undefined?`${Math.round(percent)}%`:known?'할당량 연결 대기':reading?.state==='error'?'조회 실패':reading?'연결 대기':'조회 중'}</div></div>
 })}</div>
}
export default function SystemPage(){
 const [clock,tick]=useState(0)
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
   }catch{if(!c.signal.aborted)set(old=>({...old,[id]:{label:'확인 불가',state:'error',time:Date.now()}}))}
  }))
  if(controllers.current.get(key)===c){controllers.current.delete(key);if(key==='core')wait(false);else setHistoryLoading(false);tick(Date.now())}
 }
 useEffect(()=>{void refresh(core);const timer=setInterval(()=>tick(Date.now()),30000);return()=>{clearInterval(timer);controllers.current.forEach(c=>c.abort());controllers.current.clear()}},[])
 const stats=data.summary?.summary,p=stats?.pay,m=stats?.meet,server=data.server
 const pay=data.pay&&p?.uncertain&&data.pay.state==='ok'?{...data.pay,state:'warn' as const}:data.pay
 const meet=data.google&&m?.missing?{...data.google,state:'warn' as const}:data.google
 const sms=data.sms&&data.history?.state==='warn'?{...data.sms,state:'warn' as const}:data.sms
 const checks=[data.summary,pay,meet,sms,data.db,data.vercel,server,data.usage]
 const stopped=Object.values(server?.services||{}).includes(false)
 const issue=checks.some(r=>r?.state==='warn')||[data.db,data.usage].some(r=>r?.usage?.some(u=>u.limit&&u.used>=u.limit*.9))
 const pending=loading||checks.some(r=>!r)
 const stamp=Math.min(...checks.flatMap(r=>r?[r.time]:[]))
 const stale=clock-stamp>600000
 const failed=checks.some(r=>r?.state==='error')
 const incomplete=checks.some(r=>r?.state==='unknown')||data.phone?.state!=='ok'||(data.db?.usage?.length||0)<2||(data.usage?.usage?.length||0)<3||[data.db,data.usage].some(r=>r?.usage?.some(u=>!u.limit))||!!data.vercel?.detail?.includes('미연결')
 const essential=[data.summary,pay,sms,data.db,data.vercel,...(data.google?.waiting&&!m?.missing?[]:[meet])]
 const ready=!pending&&!stopped&&!issue&&!failed&&!stale&&essential.every(r=>r?.state==='ok')
 const label=stopped?'서버 서비스 중단':pending?'시스템 확인 중':issue?'확인 필요':failed?'일부 조회 실패':stale?'새로고침 필요':ready?(incomplete?'핵심 연결 정상':'시스템 정상'):'일부 연결 대기'
 return <main className="sysPage">
  <SettingsTabs system><button className="sysRefresh" aria-label="새로고침" title={Number.isFinite(stamp)?'조회 기준 '+time(stamp):'새로고침'} disabled={loading||historyLoading} onClick={()=>{void refresh(core,true);if(data.history)void refresh(history,true)}}><RefreshCw size={18} className={loading||historyLoading?'sysSpin':''}/></button></SettingsTabs>
  <div className="sysHealth" data-tone={ready?'ok':stopped?'error':pending?'wait':issue||failed||stale?'warn':'neutral'} role="status"><span className="sysHealthIcon">{ready?<CheckCircle2/>:pending?<RefreshCw className="sysSpin"/>:<AlertCircle/>}</span><strong>{label}</strong>{ready&&incomplete&&<span className="sysHealthAside">일부 지표 연결 대기</span>}</div>
  <div className="sysGrid">
   <Card title="PayApp" icon={<CreditCard/>} r={pay}>
    <Big label="결제 대기 금액" value={valueOrDash(p?.amount)} unit={p?'원':undefined}/>
    <div className="sysMetricRow"><span>결제 대기</span><b>{valueOrDash(p?.pending)}{p?'건':''}</b></div>
    {data.pay?.state!=='ok'&&data.pay&&<div className="sysNote">{data.pay.label}</div>}
    {data.pay?.detail==='취소 확인 필요'&&<div className="sysNote sysWarn">환불 확인 필요</div>}
    {!!p?.uncertain&&<a className="sysAction sysWarn" href="/admin/finance">결제 확인 {p.uncertain}건 <ArrowUpRight size={14}/></a>}
   </Card>
   <Card title="Google Meet" icon={<Video/>} r={meet} statusLabel={data.google?.waiting?'연결 대기':undefined}>
    <Big label="예정 회의" value={valueOrDash(m?.planned)} unit={m?'건':undefined}/>
    <div className="sysMetricRow"><span>링크 준비</span><b>{m?`${money(m.ready)} / ${money(m.planned)}건`:'—'}</b></div>
    {m&&m.planned>0&&<Track percent={m.ready/m.planned*100} label="Meet 링크 준비율"/>}
    <div className="sysMeetLine"><span>오늘 {valueOrDash(m?.today)}{m?'건':''}</span><span className={m?.missing?'sysWarn':''}>미생성 {valueOrDash(m?.missing)}{m?'건':''}</span>{!!m?.unknown&&<span>미분류 {m.unknown}건</span>}</div>
    <div className="sysActions"><a className="sysAction" href="/admin/meet">계정 설정 <ArrowUpRight size={14}/></a>{!!m?.missing&&<a className="sysAction sysWarn" href="/admin/calendar">일정 확인 <ArrowUpRight size={14}/></a>}</div>
   </Card>
   <Card title="SOLAPI" icon={<MessageSquare/>} r={sms}>
    <Big label="사용 가능 잔액" value={valueOrDash(sms?.balance)} unit={sms?.balance!==undefined?'원':undefined}/>
    <div className="sysActions"><a className="sysAction sysButton" href="https://console.solapi.com/balance" target="_blank" rel="noreferrer">충전하기 <ArrowUpRight size={14}/></a>{sms?.state==='warn'&&<span className="sysNote sysWarn">{sms.label}</span>}</div>
    <details className="sysDisclosure" onToggle={e=>{if(e.currentTarget.open)void refresh(history)}}><summary>발송 상태 <ChevronDown size={14}/></summary><div className="sysNote">{data.history?.label||'조회 중'} {data.history?.state==='warn'&&<a className="sysAction" href="/admin/alerts">발송 내역</a>}</div></details>
   </Card>
   <Card title="제로콜" icon={<Phone/>} r={data.phone} statusLabel={data.phone?.phone?'연결 대기':undefined}>
    <Big label="등록 대표번호" value={data.phone?.phone||'—'}/>
    <div className="sysNote">{data.phone?.phone?'홈페이지 등록 번호':status(data.phone)}</div>
   </Card>
   <Card title="스마일서브" icon={<Server/>} r={server} wide>
    <div className="sysServerBody"><div className="sysGauges"><Gauge label="CPU" value={server?.metrics?.cpu}/><Gauge label="RAM" value={server?.metrics?.memory}/><Gauge label="디스크" value={server?.metrics?.disk}/></div>
    <div className="sysServiceList">{(['aude-relay','aude-payapp','caddy'] as const).map(k=>{
     const v=server?.services?.[k],responded=k==='aude-relay'?data.sms?.balance!==undefined:k==='aude-payapp'?!!data.pay?.detail:false
     return <div key={k}><span>{k==='aude-relay'?'문자 릴레이':k==='aude-payapp'?'결제 릴레이':'Caddy'}</span><span><Dot state={v===false?'error':v===true||responded?'ok':'unknown'}/>{v===false?'중단':v===true?'작동 중':responded?'응답 확인':server?'연결 대기':'조회 중'}</span></div>
    })}</div></div>
   </Card>
   <Card title="Vercel" icon={<Triangle/>} r={data.vercel}>
    <div className="sysMetricRow sysUsageHeading"><span>이번 달 팀 사용량</span><b>{data.usage?.usage?.length?'':status(data.usage)}</b></div>
    <UsageRows reading={data.usage} names={['데이터 전송량','함수 CPU','요청량']}/>
    {data.vercel?.detail?.includes('미연결')&&<div className="sysNote">최근 배포 조회 · 연결 대기</div>}
    {data.vercel?.state==='warn'&&<div className="sysNote sysWarn">{data.vercel.label}</div>}
   </Card>
   <Card title="Supabase" icon={<Database/>} r={data.db}>
    <div className="sysMetricRow sysUsageHeading"><span>현재 저장 용량</span></div>
    <UsageRows reading={data.db} names={['데이터베이스','스토리지']}/>
   </Card>
  </div>
 </main>
}
