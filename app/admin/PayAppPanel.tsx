'use client'
import {useEffect,useRef,useState} from 'react'
import RefundFields,{useRefund} from './RefundFields'
import {Check,Undo2,Landmark,CreditCard,RefreshCw} from 'lucide-react'
import {officeFetch} from './officeData'
import {cleared,chargeTotals,payappPending,won,type OperationRow,type PayAppState} from '../lib/operations-model'
import './payapp.css'
const labels:Record<PayAppState,string>={sending:'요청 결과 확인 중',requested:'결제 대기',unknown:'발송 확인 필요',rejected:'요청 거절',cancelled:'결제 요청 취소',paid:'결제 완료',partial:'부분 환불',refunded:'전액 환불',review:'거래 확인 필요'}
type Health={cancelSupported:boolean;ready:boolean;live:boolean;enabled:boolean;eligible:boolean}
export default function PayAppPanel({transfer,row,busy,lock,update,visit,status,back,personal}:{transfer?:()=>void;visit?:OperationRow;status?:string;back?:()=>void;personal?:boolean;row:OperationRow;busy:boolean;lock:(v:boolean)=>void;update:(v:OperationRow)=>void}){
 const [health,setHealth]=useState<Health|null>(null),[failure,setFailure]=useState(''),[loading,setLoading]=useState(false),[confirming,setConfirming]=useState(false)
 const [editing,edit]=useState(false),[notice,tell]=useState('')
 const active=useRef(false),latest=useRef(row),onUpdate=useRef(update),inflight=useRef(false)
 latest.current=row;onUpdate.current=update
 const p=row.data.payapp,due=chargeTotals(row.data).due,canStart=!p&&!row.data.archived&&due>=1000&&cleared(row.data)
 const activePayment=!!p
 const poll=payappPending(row.data)||p?.state==='paid'||p?.state==='partial'
 const [checking,checkState]=useState('idle')
 useEffect(()=>{
  if(checking!=='done'&&checking!=='failed')return
  const timer=setTimeout(()=>checkState('idle'),2200)
  return ()=>clearTimeout(timer)
 },[checking])
 async function refresh(signal?:AbortSignal,manual=false){
  if(manual)checkState('loading')
  try{
   const r=await officeFetch('/api/admin/payapp?charge='+row.id,{cache:'no-store',signal}),v=await r.json()
   if(!r.ok)throw Error(v.error||'연결 확인 실패')
   if(signal?.aborted||!active.current)return
   setHealth(v);setFailure('');if(manual)checkState('done')
   if(v.row?.id===latest.current.id&&v.row.data.version>latest.current.data.version)onUpdate.current(v.row)
  }catch(e){if(manual)checkState('failed');if(active.current&&!signal?.aborted)setFailure('페이앱 연결 상태를 확인하지 못했어요.')}
 }
 useEffect(()=>{
  if(!canStart&&!activePayment)return
  active.current=true
  const controller=new AbortController()
  void refresh(controller.signal)
  let timer:ReturnType<typeof setInterval>|undefined
  const check=()=>{if(!document.hidden&&!inflight.current)void refresh(controller.signal)}
  if(poll){timer=setInterval(check,20000);window.addEventListener('focus',check)}
  return()=>{active.current=false;controller.abort();clearInterval(timer);window.removeEventListener('focus',check)}
 },[row.id,canStart,activePayment,poll])
 const {net,refunded,received}=chargeTotals(row.data)
 const f=useRefund(received,net)
 const pending=row.data.refundRequest
 useEffect(()=>{if(visit&&row.data.archived&&row.data.archiveSource==='appointment'&&visit.data.status==='예약'&&refunded>0)location.reload()},[row.data.archived,refunded,visit?.id])
 useEffect(()=>{edit(false);tell('');f.reset()},[row.id,p?.state,refunded])
 const waiting=p?.state==='requested'
 const enabled=health?.cancelSupported&&health.ready&&health.enabled&&health.live
 async function cancel(){
  const value=waiting?0:f.amount
  if(pending||(!waiting&&!f.valid)||!enabled||!p||busy||inflight.current||(!waiting&&(!Number.isSafeInteger(value)||value<1||value>net)))return
  if(!window.confirm([row.data.clientName,row.data.title,waiting?'미결제 링크를 취소할까요?':won(value)+'을 실제 환불할까요?', status?'승인 후 일정 '+status:'상담 일정은 유지됩니다.'].join('\n')))return
  inflight.current=true;lock(true);setLoading(true);edit(false)
  const state=p.state,baseline=refunded
  try{
   const r=await officeFetch('/api/admin/payapp',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:row.id,version:row.data.version,intent:p.id,action:waiting?'withdraw':'refund',amount:value,confirmed:true,meta:{basis:f.basis,reason:f.reason,visit:visit?.id,version:visit?.data.version,status}})})
   const v=await r.json()
   if(!r.ok)throw Error(v.error||'판매자센터에서 결과를 확인해 주세요.')
   if(latest.current.data.payapp?.state===state&&chargeTotals(latest.current.data).refunded===baseline)tell('요청 접수 · 페이앱 승인 결과를 기다리고 있어요.')
   if(v.row?.id===row.id&&v.row.data.version>latest.current.data.version)onUpdate.current(v.row)
  }catch(e){tell((e as Error).message+' · 중복 요청하지 마세요.')}
  finally{inflight.current=false;lock(false);setLoading(false);void refresh()}
 }
 const transferButton=transfer&&!p&&due>0?<button className="recordTransfer" type="button" disabled={busy||loading} onClick={transfer}><Landmark size={17}/>계좌이체 기록</button>:null
 if(!canStart&&!p)return transferButton?<div className="settlementButtons">{transferButton}</div>:null
 const ready=!!(health?.enabled&&health.ready&&health.live&&health.eligible)
 async function send(){
  if(!ready||inflight.current)return
  inflight.current=true;setLoading(true);lock(true);setConfirming(false);setFailure('')
  try{
   const r=await officeFetch('/api/admin/payapp',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:latest.current.id,version:latest.current.data.version,confirmed:true})}),v=await r.json()
   if(!r.ok)throw Error(v.error||'결제 요청 확인 필요')
   if(v.row?.id===latest.current.id&&v.row.data.version>=latest.current.data.version)onUpdate.current(v.row)
  }catch(e){setFailure((e as Error).message+' · 다시 요청하기 전 상태를 확인해 주세요.')}
  finally{setLoading(false);lock(false);inflight.current=false;void refresh()}
 }
 const checkLabel=checking==='loading'?'확인 중':checking==='done'?'조회 완료':checking==='failed'?'조회 실패':'상태 확인'
 const refreshButton=<button className="checkPayment" data-phase={checking} aria-live="polite" aria-label={checkLabel} title={checkLabel} type="button" disabled={busy||loading||checking==='loading'} onClick={()=>void refresh(undefined,true)}>
  {checking==='done'?<Check size={16}/>:<RefreshCw size={15}/>}{(p||checking!=='idle')&&checkLabel}
 </button>
 const form=<div className="payappActions">
   <RefundFields f={f} personal={personal}/>
   <button type="button" onClick={()=>{edit(false);back?.()}}>닫기</button>
   <button type="button" className="payappRefund" disabled={loading||busy||!f.valid||!enabled} onClick={cancel}>{f.amount?won(f.amount)+' ':''}페이앱 환불{status?' 후 '+status:''}</button></div>
 if(pending)return <section className="payappPanel" role="status">페이앱 환불 확인 중 · {won(pending.amount)}<small>승인 전까지 다시 요청하지 마세요.</small>{refreshButton}</section>
 if(status)return <section className="payappPanel">{notice||failure||(!enabled?'페이앱 연결을 확인해 주세요.':form)}</section>
 return <section className="payappPanel"  aria-label="페이앱 결제">
  <header><CreditCard size={19}/><strong>페이앱</strong><span data-state={p?.state||''}>{p?labels[p.state]:health?health.ready?(health.enabled&&health.live?'미수납':'결제 잠금'):'연결 확인 필요':'연결 확인 중'}</span>{!p&&refreshButton}</header>
  {row.data.checkVisit&&<small>환불 승인 후 일정이 변경되어 일정 확인이 필요해요.</small>}{p?<><div className="payappAmount">{won(p.amount)}</div>{['sending','unknown','review'].includes(p.state)&&<small>결제 내역을 페이앱에서 확인하기 전 중복 요청하지 마세요.</small>}{p.state==='requested'&&<small>결제 승인 후 수납 내역에 자동 반영됩니다.</small>}{p.state==='rejected'&&<small>페이앱에서 요청 결과를 확인해 주세요.</small>}{['requested','paid','partial'].includes(p.state)&&<>
 {!waiting&&<small>환불 가능 {won(net)}{refunded>0?' · 환불 누계 '+won(refunded):''}</small>}
 {notice?<small role="status">{notice}</small>:!enabled?<small>취소·환불은 페이앱 판매자센터에서 처리할 수 있어요.</small>:
 <div className="payappActions paymentCommands">
 {waiting?<button type="button" disabled={loading||busy} onClick={cancel}>결제 요청 취소</button>:editing?form:<button className="startRefund" type="button" disabled={busy||loading} onClick={()=>{f.reset();edit(true)}}><Undo2 size={17}/>{refunded?'추가 환불':'환불하기'}</button>}
 {!editing&&refreshButton}
 </div>}
 </>}</>:canStart&&<>{!visit&&<div className="payappAmount">{won(due)}</div>}{ready?<small>인증된 회원 휴대전화로 결제 링크를 전송합니다.</small>:<small>{health?.ready&&health.enabled&&health.live&&!health.eligible?'인증된 회원과 연결된 내담자만 결제 요청할 수 있어요.':'실결제 활성화 후 결제 요청을 보낼 수 있어요.'}</small>}</>}
  {failure&&<small role="alert">{failure}</small>}
  <div className={p?'payappActions':'payappActions settlementButtons'}>{!confirming&&transferButton}{canStart&&ready&&!confirming&&<button type="button" disabled={busy||loading} className="payappSend" onClick={()=>setConfirming(true)}><CreditCard size={17}/>페이앱 결제 요청</button>}{confirming&&<><small>실제 결제 링크를 발송할까요?</small><button type="button" onClick={()=>setConfirming(false)}>취소</button><button type="button" className="payappSend" disabled={busy||loading} onClick={()=>void send()}>발송</button></>}{p&&(notice||!enabled||!['requested','paid','partial'].includes(p.state))&&refreshButton}</div>
 </section>
}
