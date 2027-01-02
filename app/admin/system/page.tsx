'use client'
import {useEffect,useRef,useState,type ReactNode} from 'react'
import {Activity,ArrowUpRight,RefreshCw,Settings,Video,Server,Database,Phone,MessageSquare,CreditCard,Triangle} from 'lucide-react'
import type {summarizeSystem} from '../../lib/system-summary'
import './system.css'
type Usage={name:string;used:number;limit?:number;unit:string}
type Reading={time:number;label:string;state?:'ok'|'warn'|'unknown'|'error';detail?:string;balance?:number;phone?:string;metrics?:{cpu:number;memory:number;disk:number};services?:Record<string,boolean>;usage?:Usage[];summary?:ReturnType<typeof summarizeSystem>}
const ids=['summary','pay','google','sms','phone','server','vercel','db','usage']
const money=(v?:number)=>v===undefined?'—':v.toLocaleString('ko-KR')
const fmt=(v:number,unit:string)=>unit==='B'?v>=1e9?(v/1e9).toFixed(2)+' GB':(v/1e6).toFixed(1)+' MB':v.toLocaleString('ko-KR',{maximumFractionDigits:2})+' '+unit
const time=(v?:number)=>v?new Date(v).toLocaleTimeString('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit'}):'미조회'
function LinkOut({href,children}:{href:string;children:ReactNode}){return <a className="sysLink" href={href} {...(href.startsWith('https:')?{target:'_blank',rel:'noopener noreferrer'}:{})}>{children}<ArrowUpRight size={14}/></a>}
function Status({reading}:{reading?:Reading}){return <span className="sysStatus"><i data-state={reading?.state||'unknown'}/>{reading?.label||'조회 중'}</span>}
function Card({name,icon,reading,children,wide=false}:{name:string;icon:ReactNode;reading?:Reading;children:ReactNode;wide?:boolean}){return <article className={'sysCard'+(wide?' sysWide':'')}><header>{icon}<h3>{name}</h3><Status reading={reading}/></header>{children}<footer>조회 {time(reading?.time)}</footer></article>}
function Metric({label,value,unit}:{label:string;value?:number;unit:string}){return <div className="sysMetric"><small>{label}</small><strong>{money(value)}<span>{value===undefined?'':unit}</span></strong></div>}
function Row({label,value}:{label:string;value:ReactNode}){return <div className="sysRow"><span>{label}</span><b>{value}</b></div>}
function Gauge({label,value}:{label:string;value?:number}){return <div className="sysGauge"><div className="sysRing" style={{background:value===undefined?undefined:'conic-gradient('+ (value>=90?'#e87537':'#23a77a')+' '+value+'%, #edf1f5 0)'}}><div>{value===undefined?'—':Math.round(value)+'%'}</div></div><small>{label}</small></div>}
function Bar({name,reading}:{name:string;reading?:Usage}){const percent=reading?.limit?Math.round(reading.used/reading.limit*100):undefined;return <div className="sysBar"><Row label={name} value={reading?fmt(reading.used,reading.unit)+(percent===undefined?'':' · '+percent+'%'):'—'}/><div className="sysTrack" role="img" aria-label={percent===undefined?'한도 미연결':percent+'% 사용'}>{percent!==undefined&&<i style={{width:Math.min(percent,100)+'%',background:percent>=90?'#e87537':undefined}}/>}</div><small>{reading?.limit?'한도 '+fmt(reading.limit,reading.unit):reading?'한도 미연결':'지표 미연결'}</small></div>}
export default function SystemPage(){
 const [data,set]=useState<Record<string,Reading>>({}),[loading,wait]=useState(false)
 const abort=useRef<AbortController|null>(null)
 async function refresh(manual=false){
  if(abort.current)return
  const controller=new AbortController();abort.current=controller;wait(true)
  await Promise.all(ids.map(async id=>{
   try{
    const r=await fetch('/api/admin/system?id='+id+(manual?'&refresh=1':''),{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(20000)])})
    if(!r.ok)throw Error()
    const reading=await r.json()
    if(!controller.signal.aborted)set(old=>({...old,[id]:reading}))
   }catch{if(!controller.signal.aborted)set(old=>({...old,[id]:{label:'확인 불가',state:'error',time:Date.now()}}))}
  }))
  if(abort.current===controller){abort.current=null;wait(false)}
 }
 useEffect(()=>{void refresh();return()=>{abort.current?.abort();abort.current=null}},[])
 const stats=data.summary?.summary,p=stats?.pay,m=stats?.meet
 const monitored=['pay','google','sms','server','vercel','db']
 const states=monitored.map(k=>k==='pay'&&p?.uncertain||k==='google'&&m?.missing?'warn':data[k]?.state)
 const ok=states.filter(s=>s==='ok').length,attention=states.filter(s=>s==='warn'||s==='error').length,unknown=states.length-ok-attention
 const meetReading=data.google&&m?.missing?{...data.google,state:'warn' as const,label:'링크 확인 필요'}:data.google
 const payReading=data.pay&&p?.uncertain?{...data.pay,state:'warn' as const,label:'결제 확인 필요'}:data.pay
 return <main className="sysPage">
 <div className="sysTop"><div><h1>시스템 현황</h1><small>AUDE Office</small></div><div className="sysActions"><LinkOut href="/admin/settings"><Settings size={16}/>설정</LinkOut><button disabled={loading} onClick={()=>refresh(true)}><RefreshCw size={16} className={loading?'sysSpin':''}/> {loading?'조회 중':'새로고침'}</button></div></div>
 <section className="sysOverview"><div className="sysOverviewMain"><Activity size={24}/><div><strong>{loading?'시스템 확인 중':attention?'확인이 필요한 서비스가 있어요':unknown?'일부 지표 확인 필요':'조회한 서비스 정상'}</strong><small>마지막 조회 {time(Math.max(...Object.values(data).map(r=>r.time),0))}</small></div></div><div className="sysCounts"><span><i data-state="ok"/>정상 <b>{ok}</b></span><span><i data-state="warn"/>확인 필요 <b>{attention}</b></span><span><i data-state="unknown"/>미확인 <b>{unknown}</b></span></div></section>
 <h2>운영 서비스</h2><div className="sysGrid">
 <Card name="PayApp" icon={<CreditCard/>} reading={payReading}><Metric label="결제 요청 대기" value={p?.pending} unit="건"/><Row label="미결제 금액" value={p?money(p.amount)+'원':'—'}/><Row label="상태 확인 필요" value={p?p.uncertain+'건':'—'}/><Row label="환불" value={data.pay?.detail||'—'}/><LinkOut href="/admin/finance">수납 관리</LinkOut></Card>
 <Card name="Google Meet" icon={<Video/>} reading={meetReading}><Metric label="예정된 회의" value={m?.planned} unit="건"/><Row label="오늘 예정" value={m?m.today+'건':'—'}/><Row label="링크 생성" value={m?m.ready+' / '+m.planned+'건':'—'}/><Row label="링크 누락" value={m?<span className={m.missing?'sysWarn':''}>{m.missing}건</span>:'—'}/>{!!m?.unknown&&<Row label="기존 일정 · 생성 여부 미분류" value={m.unknown+'건'}/>}<LinkOut href="/admin/meet">계정 연결 및 설정</LinkOut></Card>
 <Card name="SOLAPI" icon={<MessageSquare/>} reading={data.sms&&data.sms.balance!==undefined?{...data.sms,label:data.sms.state==='ok'?'잔액 조회됨':'잔액 확인 필요'}:data.sms}><Metric label="사용 가능 잔액" value={data.sms?.balance} unit="원"/><div className="sysLinks"><LinkOut href="https://console.solapi.com/balance">충전하러 가기</LinkOut><LinkOut href="/admin/alerts">발송 내역</LinkOut></div></Card>
 <Card name="제로콜" icon={<Phone/>} reading={data.phone}><div className="sysMetric"><small>센터 대표번호</small><strong className="sysPhone">{data.phone?.phone||'—'}</strong></div><Row label="착신 및 통화 상태" value="수동 확인"/></Card>
 </div>
 <h2>시스템 인프라</h2><div className="sysGrid">
 <Card wide name="스마일서브" icon={<Server/>} reading={data.server}><div className="sysGauges"><Gauge label="CPU" value={data.server?.metrics?.cpu}/><Gauge label="메모리" value={data.server?.metrics?.memory}/><Gauge label="디스크" value={data.server?.metrics?.disk}/></div><div className="sysServices">{['aude-relay','aude-payapp','caddy'].map(k=>{const val=data.server?.services?.[k];const responded=(k==='aude-relay'&&data.sms?.balance!==undefined)||(k==='aude-payapp'&&data.pay?.detail!==undefined);return <Row key={k} label={k} value={<span className="sysStatus"><i data-state={val===true?'ok':val===false?'error':responded?'ok':'unknown'}/>{val===true?'작동 중':val===false?'중단':responded?'응답 확인':'미확인'}</span>}/>})}</div><LinkOut href="https://www.iwinv.kr">서버 관리</LinkOut></Card>
 <Card name="Vercel" icon={<Triangle/>} reading={data.vercel}><small className="sysSub">이번 달 팀 사용량</small>{['데이터 전송량','함수 CPU','요청량'].map(name=><Bar key={name} name={name} reading={data.usage?.usage?.find(u=>u.name===name)}/>)}<Row label="최근 배포" value={data.vercel?.detail||'미확인'}/><LinkOut href="https://vercel.com/dashboard">사용량 및 배포 관리</LinkOut></Card>
 <Card name="Supabase" icon={<Database/>} reading={data.db}><small className="sysSub">현재 저장 용량</small>{['데이터베이스','스토리지'].map(name=><Bar key={name} name={name} reading={data.db?.usage?.find(u=>u.name===name)}/>)}<Row label="DB 연결" value={data.db?.state==='ok'?'정상':'미확인'}/><LinkOut href="https://supabase.com/dashboard/project/dgojwpkctkoqdvsdtktn">리소스 관리</LinkOut></Card>
 </div>
 </main>
}
