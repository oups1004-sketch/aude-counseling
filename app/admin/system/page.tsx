'use client'
import {useEffect,useRef,useState,type ReactNode} from 'react'
import {CheckCircle2,AlertCircle,RefreshCw,Video,Server,Database,Phone,MessageSquare,CreditCard,ChevronDown,ChevronRight,Triangle} from 'lucide-react'
import {officePhone} from '../../office-contact'
import type {summarizeSystem} from '../../lib/system-summary'
import './system.css'
type Usage={name:string;used:number;limit?:number;unit:string}
type Reading={time:number;label:string;state?:'ok'|'warn'|'unknown'|'error';detail?:string;balance?:number;metrics?:{cpu:number;memory:number;disk:number};services?:Record<string,boolean>;usage?:Usage[];summary?:ReturnType<typeof summarizeSystem>}
const core=['summary','pay','google','sms','db','vercel']
const extra=['server','usage']
const money=(v:number)=>v.toLocaleString('ko-KR')
const fmt=(v:number,unit:string)=>unit==='B'?v>=1e9?(v/1e9).toFixed(2)+' GB':(v/1e6).toFixed(1)+' MB':v.toLocaleString('ko-KR',{maximumFractionDigits:2})+' '+unit
const time=(v:number)=>new Date(v).toLocaleTimeString('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit'})
function Dot({state}:{state?:Reading['state']}){return <i className="sysDot" data-state={state||'unknown'}/>}
function Line({icon,title,subtitle,reading,action}:{icon:ReactNode;title:string;subtitle?:ReactNode;reading?:Reading;action?:ReactNode}){
 return <div className="sysItem"><div className="sysIcon">{icon}</div><div className="sysItemText"><strong>{title}</strong><small>{subtitle||'조회 중'}</small></div><div className="sysItemEnd">{reading&&<span className="sysStatus"><Dot state={reading.state}/>{reading.state==='ok'?'정상':reading.state==='error'?'조회 실패':reading.state==='warn'?'확인 필요':'미확인'}</span>}{action}</div></div>
}
function Gauge({label,value}:{label:string;value:number}){return <div className="sysGauge"><div className="sysRing" style={{background:'conic-gradient('+(value>=90?'#e87537':'#3182f6')+' '+value+'%, #eef1f5 0)'}}><strong>{Math.round(value)}%</strong></div><small>{label}</small></div>}
function UsageRows({usage}:{usage?:Usage[]}){return usage?.length?<>{usage.map(u=>{const percent=u.limit?Math.round(u.used/u.limit*100):undefined;return <div className="sysUsage" key={u.name}><div><span>{u.name}</span><b>{fmt(u.used,u.unit)}{percent!==undefined?' · '+percent+'%':''}</b></div>{percent!==undefined&&<div className="sysTrack"><i style={{width:Math.min(percent,100)+'%'}}/></div>}</div>})}</>:<small>사용량 조회 연결 필요</small>}
export default function SystemPage(){
 const [data,set]=useState<Record<string,Reading>>({}),[loading,wait]=useState(false),[details,setDetails]=useState(false),[extraLoading,setExtraLoading]=useState(false)
 const controllers=useRef(new Map<string,AbortController>())
 async function refresh(ids:string[],manual=false){
  const key=ids===core?'core':'extra'
  if(controllers.current.has(key))return
  const c=new AbortController();controllers.current.set(key,c);(key==='core'?wait:setExtraLoading)(true)
  await Promise.all(ids.map(async id=>{
   try{
    const r=await fetch('/api/admin/system?id='+id+(manual?'&refresh=1':''),{cache:'no-store',signal:AbortSignal.any([c.signal,AbortSignal.timeout(20000)])})
    if(!r.ok)throw Error()
    const reading=await r.json()
    if(!c.signal.aborted)set(old=>({...old,[id]:reading}))
   }catch{if(!c.signal.aborted)set(old=>({...old,[id]:{label:'확인 불가',state:'error',time:Date.now()}}))}
  }))
  if(controllers.current.get(key)===c){controllers.current.delete(key);(key==='core'?wait:setExtraLoading)(false)}
 }
 useEffect(()=>{void refresh(core);return()=>{controllers.current.forEach(c=>c.abort());controllers.current.clear()}},[])
 const stats=data.summary?.summary,p=stats?.pay,m=stats?.meet
 const pay=data.pay&&p?.uncertain&&data.pay.state==='ok'?{...data.pay,state:'warn' as const}:data.pay
 const meet=data.google&&m?.missing&&data.google.state==='ok'?{...data.google,state:'warn' as const}:data.google
 const checks=[data.summary,pay,meet,data.sms,data.db,data.vercel]
 const ready=checks.every(r=>r?.state==='ok'),issue=checks.some(r=>r?.state==='warn'||r?.state==='error'),pending=checks.some(r=>!r)
 const stamp=Math.min(...checks.flatMap(r=>r?[r.time]:[]))
 const server=data.server
 return <main className="sysPage">
 <div className="sysTop"><h1>시스템 현황</h1><button className="sysRefresh" disabled={loading||extraLoading} onClick={()=>{void refresh(core,true);if(details)void refresh(extra,true)}}><RefreshCw size={17} className={loading||extraLoading?'sysSpin':''}/>새로고침</button></div>
 <section className="sysHero" data-state={ready?'ok':issue?'warn':'unknown'} aria-live="polite">
 <div className="sysHeroIcon">{ready?<CheckCircle2 size={30}/>:issue?<AlertCircle size={30}/>:<RefreshCw size={28}/>}</div><div><h2>{loading||pending?'시스템을 확인하고 있어요':ready?'핵심 서비스가 정상이에요':issue?'확인이 필요한 서비스가 있어요':'일부 상태를 확인하지 못했어요'}</h2><p>{Number.isFinite(stamp)?'조회 기준 '+time(stamp):'결제 · 화상회의 · 메시지 · 웹 · DB'}</p></div>
 </section>
 <section className="sysPanel" aria-label="운영 서비스">
 <Line icon={<CreditCard/>} title="결제" reading={pay} subtitle={p?<>대기 <b>{p.pending}건</b> · {money(p.amount)}원{p.uncertain>0&&<em> · 확인 {p.uncertain}건</em>}{data.pay?.state!=='ok'&&data.pay&&<span> · {data.pay.label}</span>}</>:data.summary?.state==='error'?'집계 실패':undefined} action={pay&&pay.state!=='ok'?<a href="/admin/finance">확인 <ChevronRight size={14}/></a>:undefined}/>
 <Line icon={<Video/>} title="Google Meet" reading={meet} subtitle={m?<>예정 <b>{m.planned}건</b> · {m.missing>0?<em>링크 누락 {m.missing}건</em>:'링크 누락 없음'}{m.unknown>0&&<span> · 미분류 {m.unknown}건</span>}{data.google&&data.google.state!=='ok'&&<span> · {data.google.label}</span>}</>:data.summary?.state==='error'?'일정 집계 실패':undefined} action={meet&&meet.state!=='ok'?<a href="/admin/meet">설정 <ChevronRight size={14}/></a>:undefined}/>
 <Line icon={<MessageSquare/>} title="메시지" reading={data.sms} subtitle={data.sms?.balance!==undefined?<>잔액 <b>{money(data.sms.balance)}원</b></>:data.sms?.label} action={<a href="https://console.solapi.com/balance" target="_blank" rel="noreferrer">충전 <ChevronRight size={14}/></a>}/>
 <Line icon={<Phone/>} title="대표전화" subtitle={<>{officePhone} · 수동 관리</>}/>
 </section>
 <section className="sysPanel" aria-label="인프라">
 <Line icon={<Triangle/>} title="웹사이트" reading={data.vercel} subtitle={data.vercel?.label||'Vercel'}/>
 <Line icon={<Database/>} title="데이터베이스" reading={data.db} subtitle={data.db?.usage?.length?data.db.usage.map(u=>u.name+' '+fmt(u.used,u.unit)).join(' · '):data.db?.label||'Supabase'}/>
 <button className="sysExpand" aria-expanded={details} onClick={()=>{setDetails(!details);if(!details)void refresh(extra);else {controllers.current.get('extra')?.abort();controllers.current.delete('extra');setExtraLoading(false)}}}><Server size={19}/><strong>서버 및 사용량</strong><span>{details?'접기':'상세 보기'}</span><ChevronDown size={18}/></button>
 {details&&<div className="sysDetails">
 <div className="sysDetailsHead"><b>스마일서브</b><span className="sysStatus"><Dot state={server?.state}/>{server?.label|| (extraLoading?'조회 중':'미확인')}</span></div>
 {server?.metrics?<><div className="sysGauges">{([['CPU',server.metrics.cpu],['메모리',server.metrics.memory],['디스크',server.metrics.disk]] as const).map(([label,value])=><Gauge key={label} label={label} value={value}/>)}</div><div className="sysServiceList">{['aude-relay','aude-payapp','caddy'].map(k=><div key={k}><span>{k}</span><span><Dot state={server.services?.[k]===true?'ok':server.services?.[k]===false?'error':'unknown'}/>{server.services?.[k]===true?'작동 중':server.services?.[k]===false?'중단':'미확인'}</span></div>)}</div></>:<small>CPU · 메모리 · 디스크 수집기 연결 필요</small>}
 <div className="sysServiceList"><div><span>문자 릴레이</span><span><Dot state={data.sms?.balance!==undefined?'ok':data.sms?.state}/>{data.sms?.balance!==undefined?'응답 확인':'미확인'}</span></div><div><span>결제 릴레이</span><span><Dot state={data.pay?.detail?'ok':data.pay?.state}/>{data.pay?.detail?'응답 확인':'미확인'}</span></div></div>
 <div className="sysDetailsHead"><b>Vercel</b><small>이번 달 팀 사용량</small></div><UsageRows usage={data.usage?.usage}/><div className="sysDetailsHead"><b>Supabase</b><small>현재 저장 용량</small></div><UsageRows usage={data.db?.usage}/>
 </div>}
 </section>
 </main>
}
