'use client'
import {useState,useEffect,useRef,FormEvent} from 'react'
import {createPortal} from 'react-dom'
import {officeFetch} from '../officeData'
import {packageFee} from '../../prices'
import {bundle,singles,direct,quote} from '../../lib/exam-order'
import {overlaps,type Operation,type OperationRow,seoulLocal} from '../../lib/operations-model'
import './registration.css'

const uses=['심리검사 신청','개인상담 중 심리검사']
const money=(n:number)=>n.toLocaleString('ko-KR')
export default function Registration({onClose,onSaved,initialClient=''}:{onClose:()=>void;onSaved:(notice:string)=>Promise<void>;initialClient?:string}){
 const dialog=useRef<HTMLDialogElement>(null)
 const [clients,setClients]=useState<{id:string;name:string;clientCode:string}[]>([])
 const [client,setClient]=useState(initialClient),[usage,setUsage]=useState(uses[0])
 const [chosen,setChosen]=useState<string[]>([]),[custom,setCustom]=useState(''),[other,setOther]=useState(false)
 const [now,setNow]=useState(false),[when,setWhen]=useState(''),[duration,setDuration]=useState(60)
 const [manual,setManual]=useState<string|null>(null),[free,setFree]=useState<boolean|null>(false)
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 const [requestId]=useState(()=>crypto.randomUUID()),[examId]=useState(()=>crypto.randomUUID())
 const [sourceLabel,setSourceLabel]=useState('')
 const [tailored,setTailored]=useState(false),[source,setSource]=useState('')
 const names=other&&custom.trim()?[...chosen,custom.trim()]:chosen
 const packed=bundle.every(n=>chosen.includes(n)),projective=chosen.filter(n=>direct.includes(n))
 const auto=free?0:tailored?packageFee:quote(names),price=manual??(auto===null?'':String(auto))
 const schedule=projective.length>0&&now
 useEffect(()=>{
  const el=dialog.current!,prev=document.body.style.overflow
  el.showModal();document.body.style.overflow='hidden'
  officeFetch('/api/admin/clients?view=schedule').then(r=>{if(!r.ok)throw Error();return r.json()}).then(setClients).catch(()=>setError('내담자를 불러오지 못했습니다.'))
  return ()=>{el.close();document.body.style.overflow=prev}
 },[])
 useEffect(()=>{
  setManual(null);setError('')
  setSource('');setTailored(false);setNow(false);setCustom('');setOther(false);setChosen([])
  let live=true
  if(!client){setFree(false);return}
  if(usage===uses[0]){
   setFree(null)
   officeFetch('/api/admin/assessment-registration?application=1&clientId='+client).then(r=>{if(!r.ok)throw Error();return r.json()}).then(({application:a})=>{
    if(!live||!a)return
    setSourceLabel(a.label);setSource(a.id);setTailored(a.plan==='custom');setChosen(a.names)
   }).catch(()=>{if(live)setError('신청서 자동 불러오기 실패 · 검사 구성을 확인해 주세요.')}).finally(()=>{if(live)setFree(false)})
   return ()=>{live=false}
  }
  setFree(null)
  officeFetch('/api/admin/assessment-registration?clientId='+client).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{if(live)setFree(d.eligible)}).catch(()=>{if(live){setFree(null);setError('결제 확인 실패 · 내담자를 다시 선택해 주세요.')}})
  return ()=>{live=false}
 },[client,usage])
 function change(list:string[]){if(!tailored)setSource('');setChosen(list);setManual(null);if(!list.some(n=>direct.includes(n)))setNow(false)}
 function close(){if(!busy&&(!(chosen.length||other||manual!==null)||confirm('작성 중인 검사 신청을 닫을까요?')))onClose()}
 function chip(n:string){
  const active=chosen.includes(n)
  return <button type="button" key={n} disabled={free===null} aria-pressed={active} onClick={()=>change(active?chosen.filter(x=>x!==n):[...chosen,n])}>{n}</button>
 }
 async function submit(e:FormEvent){
  e.preventDefault()
  if(other&&!custom.trim()){setError("기타 검사명을 입력해 주세요.");return}
  if(busy||!client||!names.length||!price||free===null)return
  setBusy(true);setError('')
  try{
   const appointment={type:'aude-appointment',clientId:client,requestId:examId,examOrder:requestId,kind:'투사검사 실시',title:'투사검사 실시',memo:projective.join(' · '),amount:0,duration,startAt:when,status:'예약'}
   if(schedule){
    if(Date.parse(when+':00+09:00')<=Date.now())throw Error('미래의 실시 일정을 선택해 주세요.')
    const res=await officeFetch('/api/admin/operations')
    if(!res.ok)throw Error('일정을 확인하지 못했습니다.')
    const rows:OperationRow[]=(await res.json()).appointments
    if(rows.some(r=>!r.data.archived&&overlaps({...appointment,startAt:when+':00+09:00'} as unknown as Operation,r.data))&&!confirm('다른 예약과 겹칩니다. 그대로 등록할까요?'))return
   }
   const r=await officeFetch('/api/admin/assessment-registration',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestId,clientId:client,tests:names,tailored,sourceRequest:source,usage,fee:free&&Number(price)===0?'3회기 무료':manual===null?'일반':'직접 입력',amount:Number(price)})})
   const d=await r.json()
   if(!r.ok)throw Error(d.error)
   let notice=d.notice
   if(schedule&&!d.existing){
    try{
     const a=await officeFetch('/api/admin/operations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(appointment)})
     if(!a.ok)throw Error()
     notice+=' · 실시 일정 예약 완료'
    }catch{notice+=' · 실시 일정 저장 미확인. 캘린더에서 확인해 주세요.'}
   }
   await onSaved(notice)
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 return createPortal(<dialog ref={dialog} className="examDialog" aria-labelledby="exam-title" onCancel={e=>{e.preventDefault();close()}}>
 <form onSubmit={submit} data-office-dirty="true">
 <header><h2 id="exam-title">검사 등록</h2><button type="button" aria-label="닫기" onClick={close}>×</button></header>
 <div className="examScroll"><fieldset disabled={busy}>
 <label>내담자<select required value={client} disabled={!!initialClient} onChange={e=>{if(client!==e.target.value){setFree(null);setClient(e.target.value)}}}><option value="">내담자 선택</option>{clients.map(c=><option key={c.id} value={c.id}>{c.name} · {c.clientCode}</option>)}</select></label>
 <div className="examSwitch">{uses.map(u=><button key={u} type="button" aria-pressed={u===usage} onClick={()=>{if(usage!==u){setFree(null);setUsage(u)}}}>{u}</button>)}</div>
 <fieldset disabled={free===null} style={{border:0,margin:0,padding:0,minWidth:0}}>
 {source&&<div style={{padding:14,background:'#eef5ff',borderRadius:12,color:'#245ba7'}}><small>신청서에서 불러온 항목</small><div style={{fontWeight:600,marginTop:4}}>{sourceLabel}</div></div>}
 {usage===uses[0]&&<button className="examPack" type="button" aria-pressed={tailored} onClick={()=>{setSource('');setTailored(!tailored);setManual(null)}}><span>개인 맞춤형 검사<small>해석상담 80분 · 투사검사 포함 가능</small></span><b>140,000원</b></button>}
 <h3>검사 선택 <small>여러 개 선택 가능</small></h3>
 <button className="examPack" type="button" aria-pressed={packed&&!tailored} onClick={()=>{setTailored(false);setSource('');change(packed&&!tailored?chosen.filter(n=>!bundle.includes(n)):Array.from(new Set([...bundle,...chosen])))}}><span>기본 성격검사 3종<small>MMPI-2 · TCI · SCT · 80분</small></span><b>140,000원　{packed&&!tailored?'':'＋'}</b></button>
 <div className="examChips">{singles.filter(n=>n!=='SCT').map(chip)}<button type="button" aria-pressed={other} onClick={()=>{if(!tailored)setSource('');setOther(!other);setManual(null)}}>기타</button></div>
 {other&&<input required aria-label="기타 검사명" maxLength={100} placeholder="기타 검사명" value={custom} onChange={e=>{setCustom(e.target.value);setManual(null)}}/>}
 </fieldset>
 <h3>투사검사 <small>SCT 외 직접 실시</small></h3><div className="examChips">{['SCT',...direct].map(chip)}</div>
 {!!projective.length&&<><div className="examSwitch">{['나중에 예약','지금 실시 일정 등록'].map((v,i)=><button key={v} type="button" aria-pressed={!!i===now} onClick={()=>setNow(!!i)}>{v}</button>)}</div>
 {now&&<div className="examTime"><label>실시 일시<input required type="datetime-local" min={seoulLocal(new Date().toISOString())} value={when} onChange={e=>setWhen(e.target.value)}/></label><label>시간(분)<input required type="number" min={10} max={480} value={duration||''} onChange={e=>setDuration(Number(e.target.value))}/></label></div>}</>}
 </fieldset></div>
 <footer>
 {names.length>0&&<div className="examSummary">{names.map((n,i)=><button type="button" disabled={busy} key={i} onClick={()=>{if(i===chosen.length){setOther(false);setManual(null)}else change(chosen.filter(x=>x!==n))}}>{n} ×</button>)}</div>}
 <label className="examCost"><span>총 검사 금액<small>{free===null?'확인 중':tailored?'맞춤형 · 고정 금액':manual!==null?'직접 수정':free?'3회기 결제 · 상담 포함':auto===null?'협의 금액 입력':''}</small></span><input readOnly={tailored} disabled={busy||free===null} inputMode="numeric" required placeholder="금액 입력" value={price?money(Number(price)):''} onFocus={e=>e.target.select()} onChange={e=>setManual(e.target.value.replace(/\D/g,'').slice(0,10))}/>원</label>
 {error&&<p role="alert">{error}</p>}
 <div className="examActions"><button type="button" disabled={busy} onClick={close}>취소</button><button disabled={busy||!client||!names.length||!price||free===null||Number(price)>1e9}>{busy?'등록 중…':names.length?'검사 '+names.length+'종 등록':'검사 등록'}</button></div>
 </footer></form></dialog>,document.body)
}
