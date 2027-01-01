import {useState,useRef,useMemo,type ReactNode} from 'react'
import {balances,allocate,corrections,chargeTotals,chargeStatus,seoulDate,paymentMethods,paymentLabel,won,type OperationRow as Row,type Operations} from '../lib/operations-model'
import './receipt.css'
import PayAppPanel from './PayAppPanel'

type Props={row:Row;data:Operations;busy:boolean;lock:(b:boolean)=>void;onEdit:()=>void;action:(a:string,f?:object)=>Promise<void>;update:(r:Row)=>void;patch:(method:string,input:object)=>Promise<Row>;initialRefund:boolean;receive:(done:(r?:Row)=>void)=>ReactNode}
export default function ReceiptPanel({row,data,busy,lock,onEdit,action,update,patch,initialRefund,receive}:Props){
 const d=row.data,t=chargeTotals(d),status=chargeStatus(d)
 const [view,show]=useState(initialRefund?'history':''),[message,say]=useState(''),[error,fail]=useState('')
 const [id,pick]=useState(''),[reason,choose]=useState('')
 const [keys,select]=useState<string[]>([]),[mode,setMode]=useState('전액'),[rate,setRate]=useState('80'),[amount,setAmount]=useState('')
 const [jobs,queue]=useState<object[]>([]),[progress,count]=useState(0)
 const guard=useRef(false)
 const visits=useMemo(()=>new Map(data.appointments.map(a=>[a.data.chargeId,a.data])),[data.appointments])
 function session(r:Row){
  const a=visits.get(r.id)
  return [a?.startAt?seoulDate(a.startAt):r.data.date,a?.kind||r.data.title,a?.sessionNo?a.sessionNo+'회기':''].filter(Boolean).join(' · ')
 }
 const options=useMemo(()=>data.charges.filter(r=>!r.data.payapp&&!r.data.archived&&(d.clientId?r.data.clientId===d.clientId:r.id===row.id))
  .flatMap(r=>balances(r.data).filter(b=>b.left>0).map(b=>({...b,r,key:r.id+'/'+b.p.id}))).sort((a,b)=>b.p.date.localeCompare(a.p.date)),[data.charges,d.clientId,row.id])
 const selected=options.filter(o=>keys.includes(o.key))
 const total=selected.reduce((n,o)=>n+o.left,0)
 const target=mode==='전액'?total:mode==='환불률'?(+rate>0&&+rate<100?Math.round(total*Number(rate)/100):0):Number(amount)
 const valid=Number.isSafeInteger(target)&&target>0&&target<=total
 const parts=allocate(selected.map(o=>o.left),valid?target:0)
 const active=(d.payments||[]).filter(p=>!p.voided)
 function go(v=''){show(v);fail('');say('');choose('')}
 async function save(a:string,f?:object){
  if(guard.current)return
  guard.current=true
  try{await action(a,f);go();say(a==='cancel-receipt'?'수납을 취소하고 미수납액에 반영했습니다.':'저장했습니다.')}
  catch(e){fail((e as Error).message)}finally{guard.current=false}
 }
 async function run(list:object[],start=0){
  if(guard.current)return
  guard.current=true;lock(true);fail('');queue(list)
  try{
   for(let i=start;i<list.length;i++){
    update(await patch('PATCH',list[i]))
    count(i+1)
   }
   queue([]);count(0);go();say('환불 기록을 저장했습니다.')
  }catch(e){fail((e as Error).message+' · 저장이 확인되지 않은 건부터 다시 시도할 수 있어요.')}
  finally{lock(false);guard.current=false}
 }
 const back=<button type="button" disabled={busy} onClick={()=>go()}>돌아가기</button>
 return <section className="receiptBox" aria-busy={busy}>
 <header><div><span>{d.clientName}</span><strong>{won(d.amount||0)}</strong></div><b data-state={status}>{status}</b>
 {!view&&<button aria-label="더보기" onClick={()=>go('more')}>•••</button>}</header>
 <small>{session(row)}</small>
 {!!(t.due||t.refunded)&&<aside>미수납 {won(t.due)}　·　환불 {won(t.refunded)}　·　순수납 {won(t.net)}</aside>}
 {message&&<p role="status">{message}</p>}
 {error&&<p role="alert">{error}</p>}
 {!view&&<>
 {active.map(p=><article key={p.id}>
 <div><strong>{p.direction==='refund'?'환불':'입금'}　{won(p.amount)}</strong>
 {p.direction==='receipt'&&!d.archived&&options.some(o=>o.r.id===row.id&&o.p.id===p.id&&o.left===p.amount)&&<button disabled={busy} onClick={()=>{pick(p.id);go('cancel')}}>수납 취소</button>}</div>
 <small>{p.date} · {paymentLabel(p)}</small>
 {p.depositor&&<p>입금자 {p.depositor} · {p.time}</p>}{p.refundReason&&<p>{p.refundReason}</p>}{p.memo&&<p>{p.memo}</p>}</article>)}
 {d.memo&&<aside>{d.memo}</aside>}
 {d.payments?.some(p=>p.voided)&&<button onClick={()=>go('history')}>취소 이력 보기</button>}
 <PayAppPanel row={row} busy={busy} lock={lock} update={update}/>
 <div className="receiptActions">{!d.payapp&&!!t.due&&<button className="main" disabled={busy} onClick={()=>go('receipt')}>수납 처리</button>}
 {!d.payapp&&!d.archived&&t.net>0&&<button className="main" disabled={busy} onClick={()=>{select(options.filter(o=>o.r.id===row.id).map(o=>o.key));setMode('전액');go('refund')}}>환불 기록</button>}</div></>}
 {view==='receipt'&&receive(r=>{go();if(r)say('입금을 기록했습니다.')})}
 {view==='more'&&<nav>{back}{!d.payapp&&<button onClick={onEdit}>항목 수정</button>}<button onClick={()=>go('memo')}>메모 수정</button><button onClick={()=>go('history')}>변경 이력</button>
 {!d.payapp&&!t.net&&d.archiveSource!=='appointment'&&<button disabled={busy} onClick={()=>{if(confirm(d.archived?'청구를 복원할까요?':'청구를 취소할까요? 기존 입출금 이력은 유지됩니다.'))void save('archive',{archived:!d.archived})}}>{d.archived?'청구 복원':'청구 취소'}</button>}
 {!d.payapp&&!visits.has(row.id)&&!d.examOrder&&<button disabled={busy} className="danger" onClick={()=>{if(confirm(d.clientName+' · '+won(d.amount||0)+' 및 연결된 모든 입출금 기록이 영구 삭제됩니다. 복구할 수 없고 실제 환불은 진행되지 않습니다. 삭제할까요?'))void save('delete')}}>기록 영구 삭제</button>}</nav>}
 {view==='history'&&<>{back}<h3>변경 이력</h3>
 {!d.payments?.length&&!d.memoHistory?.length&&<small>변경 이력이 없습니다.</small>}
 {d.payments?.map(p=><article key={p.id}>{p.date} · {p.direction==='refund'?'환불':'입금'} · {won(p.amount)} · {paymentLabel(p)}
 {p.voided&&<small>{p.voidedAt&&seoulDate(p.voidedAt)} 취소 · {p.voidReason||'기존 기록'}</small>}
 {p.depositor&&<p>입금자 {p.depositor} · {p.time}</p>}{p.refundReason&&<p>{p.refundReason}</p>}{p.memo&&<p>{p.memo}</p>}</article>)}
 {d.memoHistory?.map(m=><article key={m.at}>{seoulDate(m.at)} · 이전 메모　{m.memo||'없음'}</article>)}</>}
 {view==='memo'&&<form onSubmit={e=>{e.preventDefault();void save('charge-memo',{memo:new FormData(e.currentTarget).get('memo')})}}><label>메모<textarea name="memo" maxLength={1000} defaultValue={d.memo}/></label><div className="receiptActions">{back}<button disabled={busy} className="main">저장</button></div></form>}
 {view==='cancel'&&<form onSubmit={e=>{e.preventDefault();void save('cancel-receipt',{paymentId:id,reason,note:new FormData(e.currentTarget).get('note')})}}>
 <h3>수납 취소 · {won(active.find(p=>p.id===id)!.amount)}</h3><small>입금 기록만 취소하고 미수납으로 되돌립니다. 실제 결제는 취소되지 않습니다.</small>
 <nav>{corrections.map(v=><button type="button" key={v} aria-pressed={reason===v} onClick={()=>choose(v)}>{v}</button>)}</nav>
 <input name="note" maxLength={500} aria-label="취소 사유" required={reason==='기타'} placeholder={reason==='기타'?'취소 사유 입력':'추가 설명 (선택)'}/>
 <div className="receiptActions">{back}<button disabled={busy||!reason} className="main">수납 취소 확정</button></div></form>}
 {view==='refund'&&(jobs.length?<><p>{jobs.length}건 중 {progress}건 저장 확인</p>{!busy&&<div className="receiptActions">{back}<button className="main" onClick={()=>run(jobs,progress)}>남은 기록 다시 저장</button></div>}</>:<form onSubmit={e=>{
  e.preventDefault()
  if(!valid||parts.some(n=>!n))return
  const fields=Object.fromEntries(new FormData(e.currentTarget)),batchId=crypto.randomUUID()
  const groups=new Map<string,object[]>()
  selected.forEach(({r,p},i)=>{const items=groups.get(r.id)||[];items.push({receiptId:p.id,paymentId:crypto.randomUUID(),amount:parts[i]});groups.set(r.id,items)})
  void run(Array.from(groups,([id,items])=>({...fields,id,items,batchId,confirmed:true,clientId:d.clientId||'',version:selected.find(o=>o.r.id===id)!.r.data.version,action:'refund-set'})))
 }}>
 <div className="refundHeading">환불할 입금 선택 <span>{selected.length}건 선택</span></div>
 <div className="receiptChoices">{options.map(({key,r,p,left})=><button key={key} type="button" aria-pressed={keys.includes(key)} onClick={()=>select(k=>k.includes(key)?k.filter(v=>v!==key):[...k,key])}>
 <span>{[visits.get(r.id)?.kind||r.data.title,visits.get(r.id)?.sessionNo?visits.get(r.id)?.sessionNo+'회기':''].filter(Boolean).join(' · ')}</span>
 <strong>{left<p.amount?'잔액 ':''}{won(left)}</strong>
 <small>{visits.get(r.id)?.startAt?'일정 '+seoulDate(visits.get(r.id)!.startAt!)+'　':r.data.date&&r.data.date!==p.date?'이용일 '+r.data.date+'　':''}입금 {p.date}</small>
 <small>{paymentLabel(p)}</small></button>)}</div>
 <div className="refundHeading">환불액 계산</div>
 <nav className="refundModes" aria-label="계산 방식">{['전액','환불률','금액 입력'].map(v=><button key={v} type="button" aria-pressed={mode===v} onClick={()=>setMode(v)}>{v}</button>)}</nav>
 {mode==='환불률'&&<div className="rateBlock"><nav className="refundPresets" aria-label="환불률 빠른 선택">{['90','80','70','50'].map(v=><button key={v} type="button" aria-pressed={rate===v} onClick={()=>setRate(v)}>{v}%</button>)}</nav><label>직접 입력<span><input type="number" required min="0.01" max="99.99" step=".01" value={rate} onChange={e=>setRate(e.target.value)}/>%</span></label></div>}
 {mode==='금액 입력'&&<label>환불액 (원)<input type="number" required min="1" max={total} value={amount} onChange={e=>setAmount(e.target.value)}/></label>}
 <aside className="refundSummary"><div>선택 잔액<span>{won(total)}</span></div><div>차감액<span>{valid?won(total-target):'—'}</span></div><div>환불액<strong>{valid?won(target):'—'}</strong></div></aside>
 {valid&&parts.some(n=>!n)&&<small>각 입금에 최소 1원씩 배분되도록 금액을 조정해 주세요.</small>}
 <label>환불일<input required name="date" type="date" min={selected.map(o=>o.p.date).sort().at(-1)} max={seoulDate()} defaultValue={seoulDate()}/></label>
 <label>환불 방식<select name="method"><option value="">각 입금과 동일</option>{paymentMethods.map(m=><option key={m} value={m}>{paymentLabel({method:m})}</option>)}</select></label>
 <label>환불 사유<input name="refundReason" required pattern=".*\S.*" maxLength={1000}/></label>
 <label>메모 (선택)<input name="memo" maxLength={1000}/></label>
 <label className="verify"><input type="checkbox" required name="confirmed"/>실제 환불을 완료했습니다. 오피스에는 기록만 저장됩니다.</label>
 <div className="receiptActions">{back}<button className="main" disabled={busy||!valid||parts.some(n=>!n)}>환불 기록 저장</button></div>
 </form>)}
 </section>
}
