'use client';
import RefundFields,{useRefund} from './RefundFields'
import RefundSummary from '../lib/RefundSummary'
import OfficeSegments from './OfficeSegments'
import Attachment from '../Attachment'
import Ledger from './Ledger'
import OfficeLoading from "./loading";
import { officeFetch } from "./officeData";
import { calendarState,visitActionHint,visitActionTime,accountLabel,paymentLabel,expenseAccount, type AccountFilter } from '../lib/operations-model';
function counselingFee(kind:string){return kind==='개인상담'?80000:90000}
import { interpretationMinutes,bookingGroup,type AssessmentEntry } from '../lib/assessment-hub-model';

import Link from 'next/link';
import { FormEvent,memo,useCallback,useMemo,useEffect,useRef,useState } from 'react';
import { chargeStatus,correctableReceipt,manualReceipt,OperationRow,OperationType,Operations,appointmentKinds,paymentMethods,expenseCategories,seoulDate,seoulLocal,won,chargeTotals,payappPending,overlaps } from '../lib/operations-model';
import {visibleName,firstVisits} from "./calendarCards"
import {Video,Plus,X,CircleCheck,CalendarX2,UserRoundMinus,Ellipsis, Pencil, UserRound, CalendarDays, Wallet, Trash2,Download,ChevronLeft,ChevronRight} from 'lucide-react'
import './operations.css';
import './warm-calendar.css'
import VisitNotes from './VisitNotes'

type Client={id:string;name:string;clientCode:string;status:string;lastSessionNo?:number;};
type Holiday={date:string;name:string};
async function api(method='GET',body?:unknown,previewCalendar=false){const r=await officeFetch('/api/admin/operations'+(previewCalendar?'?previewCalendar=1':''),{method,cache:'no-store',...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const data=await r.json();if(!r.ok)throw new Error(data.error||'저장하지 못했습니다.');return data;}
export default function OperationsWorkspace({mode}:{mode:'calendar'|'finance'}){
 const [account,setAccount]=useState<AccountFilter>('all');
 const [data,setData]=useState<Operations>({appointments:[],charges:[],expenses:[]});const [clients,setClients]=useState<Client[]>([]);const [holidays,setHolidays]=useState<Holiday[]>([]);const [loading,setLoading]=useState(true);const [ready,setReady]=useState(false);const [error,setError]=useState('');const [notice,setNotice]=useState('');const [month,setMonth]=useState(seoulDate().slice(0,7));const [day,setDay]=useState(seoulDate());const [calendarView,setCalendarView]=useState<'month'|'week'>('month');const [refundView,setRefundView]=useState(false);const [clientFilter,setClientFilter]=useState('');const [editing,setEditing]=useState<{type:OperationType;row?:OperationRow;start?:string;interpret?:string;examOrder?:string}|null>(null);const [detail,setDetail]=useState<OperationRow|null>(null);const [busy,setBusy]=useState(false);
 async function load(){const [operations,r]=await Promise.all([api('GET',undefined,mode==='calendar'),officeFetch('/api/admin/clients?view=schedule',{cache:'no-store'})]);if(!r.ok)throw new Error(r.status===401?'관리자 로그인 후 이용해 주세요.':'내담자 목록을 불러오지 못했습니다.');setData(operations);setClients(await r.json());setReady(true);}
 useEffect(()=>{load().catch(e=>setError(e.message)).finally(()=>setLoading(false));setClientFilter(new URLSearchParams(location.search).get('client')||'');},[]);
 useEffect(()=>{if(!ready||mode!=='calendar')return;const q=new URLSearchParams(location.search);const startDay=q.get('new');
 if(startDay && /^\d{4}-\d{2}-\d{2}$/.test(startDay) && Number.isFinite(Date.parse(startDay))){
   setDay(startDay);
   setMonth(startDay.slice(0,7));
   setEditing({type:'aude-appointment',start:startDay+'T19:00',interpret:q.get('interpret')||''});
 }else if(q.get('exam'))setEditing({type:'aude-appointment',examOrder:q.get('exam')||''});else if(q.get('interpret'))setEditing({type:'aude-appointment',interpret:q.get('interpret')||''});else if(q.get('appointment')){const row=data.appointments.find(r=>r.id===q.get('appointment'));if(row)setDetail(row);}},[ready]);
 const year=month.slice(0,4)
 useEffect(()=>{
   if(mode!=='calendar')return
   const controller=new AbortController()
   officeFetch('/api/admin/holidays?year='+year,{cache:'force-cache',signal:controller.signal})
     .then(async r=>r.ok?r.json():{holidays:[]})
     .then(r=>{if(!controller.signal.aborted)setHolidays(r.holidays||[])})
     .catch(()=>{if(!controller.signal.aborted)setHolidays([])})
   return ()=>controller.abort()
 },[mode,year]);
 useEffect(()=>{
 if(!ready||busy||editing||detail)return
 let active=true,refreshing=false
 const refresh=async()=>{if(document.hidden||refreshing)return
 refreshing=true
 try{
 const [operations,r]=await Promise.all([api('GET',undefined,mode==='calendar'),officeFetch('/api/admin/clients?view=schedule',{cache:'no-store'})])
 if(!r.ok)throw Error()
 const list=await r.json()
 if(active){setData(operations);setClients(list)}
 }catch{if(active)setError('일정과 수납 정보를 갱신하지 못했습니다.')}finally{refreshing=false}}
 const timer=setInterval(refresh,60000)
 window.addEventListener('focus',refresh)
 return ()=>{active=false;clearInterval(timer);window.removeEventListener('focus',refresh)}
 },[ready,busy,editing,detail])
 function replace(row:OperationRow & {linkedCharge?:OperationRow}){if(row.linkedCharge)replace(row.linkedCharge);const key=row.data.type==='aude-appointment'?'appointments':row.data.type==='aude-charge'?'charges':'expenses';setData(d=>({...d,[key]:d[key].some(r=>r.id===row.id)?d[key].map(r=>r.id===row.id?row:r):[row,...d[key]]}));setDetail(d=>d?.id===row.id?row:d);}
 async function mutate(row:OperationRow,action:string,fields:object={}){setBusy(true);setError('');try{if(action==='delete'){await api('DELETE',{id:row.id,version:row.data.version});setDetail(null);await load();if(row.data.type==='aude-appointment')setNotice('일정을 삭제했어요.');return}const updated=await api('PATCH',{id:row.id,version:row.data.version,action,...fields});replace(updated);setNotice('변경사항을 저장했습니다.');}catch(e){setError((e as Error).message);throw e;}finally{setBusy(false);}}
 const bills=useMemo(()=>new Map(data.charges.map(c=>[c.id,c.data])),[data.charges])
 const byDay=useMemo(()=>{
 const index=new Map<string,OperationRow[]>()
 if(mode!=='calendar')return index
 const calendarItems=[...data.appointments].sort((a,b)=>Date.parse(a.data.startAt!)-Date.parse(b.data.startAt!));
 for(const entry of calendarItems){
   const bill=bills.get(entry.data.chargeId||'')
   const row={...entry,paymentState:overviewState(entry.data,bill)}

   const key=seoulDate(row.data.startAt!)
   const list=index.get(key)
   if(list)list.push(row)
   else index.set(key,[row])
 }
 return index
 },[data.appointments,mode,bills])
 const holidayIndex=useMemo(()=>new Map(holidays.map(h=>[h.date,h.name] as const)),[holidays])
 const holidayName=(date:string)=>holidayIndex.get(date)

 const weekdays=['일','월','화','수','목','금','토'];const first=new Date(month+'-01T00:00:00Z'),last=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate(),offset=first.getUTCDay();const cells=Array.from({length:Math.ceil((offset+last)/7)*7},(_,n)=>n-offset+1).map(n=>n>0&&n<=last?month+'-'+String(n).padStart(2,'0'):null);
 function moveMonth(n:number){direction.current=n;const d=new Date(month+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);setMonth(d.toISOString().slice(0,7));setDay(d.toISOString().slice(0,10));}
 const weekStart=new Date(day+'T00:00:00Z');weekStart.setUTCDate(weekStart.getUTCDate()-(weekStart.getUTCDay()+6)%7);const weekDays=Array.from({length:7},(_,n)=>{const d=new Date(weekStart);d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);});function movePeriod(n:number){if(mode!=='calendar'||calendarView==='month'){moveMonth(n);return}const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n*7);const next=d.toISOString().slice(0,10);setDay(next);setMonth(next.slice(0,7))}
 const weekEvents=calendarView==='week'?weekDays.flatMap(date=>byDay.get(date)||[]):[]
 const minutes=(r:OperationRow)=>{const [h,m]=seoulLocal(r.data.startAt!).slice(11).split(':').map(Number);return h*60+m}
 const firstHour=Math.min(8,...weekEvents.map(r=>Math.floor(minutes(r)/60))),lastHour=Math.min(24,Math.max(22,...weekEvents.map(r=>Math.ceil((minutes(r)+(r.data.duration||60))/60))))
 const hours=Array.from({length:lastHour-firstHour},(_,i)=>firstHour+i)
 const today=seoulDate()
 const clock=(minute:number)=>String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0')
 
 const [pickYear,pick]=useState<number|null>(null)
 const weekly=calendarView==='week'
 const [masked,mask]=useState(true)
 const sheet=useRef<HTMLDialogElement>(null)
 const [highlight,focusStatus]=useState('')
 useEffect(()=>{
   const narrow=window.matchMedia('(max-width: 900px)')
   const resize=()=>{if(!narrow.matches)sheet.current?.close()}
   narrow.addEventListener('change',resize)
   return ()=>narrow.removeEventListener('change',resize)
 },[])
 useEffect(()=>{try{mask(localStorage.getItem('aude-mask-calendar')==='1')}catch{}},[])
 const nameOf=(r:OperationRow)=>visibleName(r.data.clientName,masked)
 const createVisit=useCallback((date:string)=>{
   if(!ready||busy||loading)return
   setDay(date)
   setMonth(date.slice(0,7))
   setEditing({type:'aude-appointment',start:date+'T19:00'})
 },[ready,busy,loading])
 const showAll=useCallback((date:string)=>{
  setDay(date)
  if(window.matchMedia('(max-width: 900px)').matches)sheet.current?.showModal()
 },[])
 const touch=useRef<{x:number;y:number}|null>(null)
 const swipeAt=useRef(0)
 const direction=useRef(1)
 const dayRows=byDay.get(day)??[]
 const agendaContent=()=> <>
   <header>
     <h2>{Number(day.slice(5,7))}월 {Number(day.slice(-2))}일 <small>{dayRows.length}건</small></h2>
     <button disabled={!ready||busy||loading} aria-label="선택한 날짜에 일정 등록" onClick={()=>{sheet.current?.close();createVisit(day)}}><Plus size={19}/></button>
     <button className="sheetDismiss" aria-label="목록 닫기" onClick={()=>sheet.current?.close()}><X size={18}/></button>
   </header>
   {holidayName(day)&&<small className="dayHoliday">{holidayName(day)}</small>}
   <div key={day} className="dayVisits">
   {!dayRows.length&&<p>{loading?'불러오는 중…':'등록된 일정이 없어요.'}</p>}
   {dayRows.map(r=><button className="dayVisit" key={r.id} data-muted={!!highlight&&dotState(r)!==highlight}
     onClick={()=>{sheet.current?.close();setDetail(r)}}>
     <span><time>{seoulLocal(r.data.startAt!).slice(11)}</time><small>{r.data.duration}분</small></span>
     <span><strong>{r.id.startsWith('preview-')?'[가상] ':''}{nameOf(r)}</strong>
       <small>{r.data.kind}{r.data.kind==='개인상담'&&r.data.sessionNo?' · '+r.data.sessionNo+'회기':''}</small></span>
     <span className="dayBadge" data-payment={r.paymentState}>{r.paymentState}</span>
     <ChevronRight size={15}/>
   </button>)}
   </div>
 </>
 return <main className={'adminShell adminDesign opsWorkspace '+(mode==='finance'?'financePage':'audeCalendar')}>
 <section className="adminDashboard workspacePage"><div className="opsHeading"><div><h1>{mode==='calendar'?'일정 관리':'수납·지출'}</h1></div>{mode==='calendar'?<button className="opsPrimary" disabled={loading||busy||!ready} onClick={()=>setEditing({type:'aude-appointment',start:day+'T19:00'})}>+ 일정 등록</button>:<button className="opsPrimary" disabled={loading||busy||!ready} onClick={()=>setEditing({type:'aude-expense',start:day+'T19:00'})}>+ 지출 등록</button>}</div>
 {error&&<p className="opsError" role="alert">{error}</p>}{notice&&<p className="opsNotice" role="status">{notice}</p>}{loading?<OfficeLoading />:!ready?<div className="opsEmpty"><Link href="/admin">접수 화면에서 관리자 로그인하기 ↗</Link><button onClick={()=>load().then(()=>setError('')).catch(e=>setError(e.message))}>다시 불러오기</button></div>:<>
 {mode==='calendar'&&data.appointments.filter(r=>r.cancelRequest).map(r=><button className="opsNotice" key={r.id} style={{display:'block',width:'100%',textAlign:'left',cursor:'pointer',padding:12,borderRadius:12}} onClick={()=>setDetail(r)}>취소 요청　{nameOf(r)} · {seoulLocal(r.data.startAt!).replace('T',' ')}　확인하기 →</button>)}
 {mode==='finance'?( <div className="opsToolbar slimTools"><div className="opsMonth"><button aria-label={'이전 달'} onClick={()=>movePeriod(-1)}>←</button><input type="month" aria-label="기준 월" value={month} min="2000-01" max="2100-12" onChange={e=>{if(e.target.value){setMonth(e.target.value);setDay(e.target.value+'-01');}}}/><button aria-label={'다음 달'} onClick={()=>movePeriod(1)}>→</button><button onClick={()=>{setMonth(seoulDate().slice(0,7));setDay(seoulDate());}}>오늘</button></div><select aria-label="내담자 필터" value={clientFilter} onChange={e=>setClientFilter(e.target.value)}><option value="">전체 내담자</option>{clients.map(c=><option key={c.id} value={c.id}>{c.name} · {c.clientCode}</option>)}</select>{mode==='finance'&&<select aria-label="계좌 필터" value={account} onChange={e=>setAccount(e.target.value as AccountFilter)}>{(['all','aude','counselor','unknown'] as const).map(a=><option key={a} value={a}>{accountLabel(a)}</option>)}</select>}<button title="엑셀 내려받기" aria-label="엑셀 내려받기" onClick={()=>import('../lib/operations-export').then(m=>m.downloadOperations(data,month,mode==='finance'?account:'all')).catch(()=>setError('엑셀 파일을 만들지 못했습니다.'))}><Download size={17}/></button></div>):<div className="audeDates">
 <div className="periodTitle">
 <button aria-label={weekly?'이전 주':'이전 달'} onClick={()=>movePeriod(-1)}><ChevronLeft size={21}/></button>
 <button className="monthName" aria-haspopup="dialog" aria-label={month+' 연월 선택'} onClick={()=>pick(Number(year))}>
 <strong aria-live="polite">{weekly?weekDays[0].slice(5).replace('-','.')+' – '+weekDays[6].slice(5).replace('-','.'):year+'년 '+Number(month.slice(5))+'월'}</strong>
 </button>
 <button aria-label={weekly?'다음 주':'다음 달'} onClick={()=>movePeriod(1)}><ChevronRight size={21}/></button>
 </div>
 <div className="calendarTools"><button onClick={()=>{setMonth(today.slice(0,7));setDay(today)}}>오늘</button>
 <OfficeSegments className="opsTabs" aria-label="일정 보기">{(['month','week'] as const).map(v=><button key={v} aria-pressed={calendarView===v} className={calendarView===v?'active':''} onClick={()=>setCalendarView(v)}>{v==='month'?'월간':'주간'}</button>)}</OfficeSegments>
 </div>
 {pickYear!==null&&<Dialog title="연월 선택" onClose={()=>pick(null)}>
 <div className="yearChoice"><select aria-label="연도" value={pickYear} onChange={e=>pick(Number(e.target.value))}>{Array.from({length:101},(_,i)=><option key={i} value={2000+i}>{2000+i}년</option>)}</select>
 <div>{Array.from({length:12},(_,i)=>{
 const value=pickYear+'-'+String(i+1).padStart(2,'0')
 return <button key={value} aria-pressed={value===month} onClick={()=>{direction.current=value<month?-1:1;setMonth(value);setDay(value+'-01');pick(null)}}>{i+1}월</button>
 })}</div></div></Dialog>}
 </div>}
{mode==='calendar'?<>
 {calendarView==='month'?<div className="monthLayout"><div className="monthPaper"><div className="dotMonth warmMonth" key={month} data-back={direction.current<0}
 onTouchStart={e=>{const t=e.touches[0];touch.current=e.touches.length===1?{x:t.clientX,y:t.clientY}:null}}
 onTouchCancel={()=>{touch.current=null}}
 onTouchEnd={e=>{
  const start=touch.current;touch.current=null
  if(!start||e.touches.length)return
  const dx=e.changedTouches[0].clientX-start.x,dy=e.changedTouches[0].clientY-start.y
  if(Math.abs(dx)>54&&Math.abs(dx)>1.7*Math.abs(dy)){swipeAt.current=Date.now();movePeriod(dx<0?1:-1)}
 }}
 onClickCapture={e=>{if(e.detail&&Date.now()-swipeAt.current<320){e.stopPropagation();e.preventDefault()}}}>{weekdays.map((w,n)=><div key={w} className={'opsWeekday '+(n===0||n===6?'weekend':'')}>{w}</div>)}{cells.map((date,n)=>date?
 <MonthDay key={date} date={date} selected={day===date} today={date===today} holiday={holidayName(date)}
   weekend={n%7===0||n%7===6} rows={byDay.get(date)} highlight={highlight} select={showAll} create={createVisit}/>:
 <div key={'blank'+n} aria-hidden="true"/>)}</div>
 <div className="dotKey" role="group" aria-label="일정 상태 강조">
 {dotLabels.map(label=><button key={label} aria-pressed={highlight===label} onClick={()=>{
   focusStatus(highlight===label?'':label)
 }}><i data-payment={label}/>{label}</button>)}
 </div></div>
 <section className="dayPanel">{agendaContent()}</section>
 <dialog className="daySheet" ref={sheet} aria-label="선택한 날짜의 일정" onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close()}}>
 <div className="dayPanel">{agendaContent()}</div></dialog>
 </div>:<div className="opsWeekScroll"><div className="opsWeekGrid" style={{'--week-hours':hours.length} as React.CSSProperties}><div className="opsWeekCorner">시간</div>{weekDays.map(date=><div key={date} className="opsWeekHead" onDoubleClick={()=>createVisit(date)} title="더블클릭하여 일정 등록" data-today={date===today}><span>{weekdays[new Date(date+'T00:00:00Z').getUTCDay()]}</span><strong>{Number(date.slice(-2))}</strong>{holidayName(date)&&<small>{holidayName(date)}</small>}</div>)}<div className="opsWeekTimes">{hours.map(h=><div key={h}>{clock(h*60)}</div>)}</div>{weekDays.map(date=>{
 const rows=byDay.get(date)??[]
 const lanes:number[]=[]
 const positioned=rows.map(row=>{const start=minutes(row),end=start+(row.data.duration||60);let lane=lanes.findIndex(v=>v<=start);if(lane<0)lane=lanes.length;lanes[lane]=end;return {row,start,end,lane}})
 return <div key={date} className="opsWeekColumn" data-today={date===today}>{hours.map(h=><button className="opsWeekBlank" key={h} title={date+' '+clock(h*60)+' 일정 등록'} aria-label={date+' '+clock(h*60)+' 일정 등록'} onClick={()=>{setDay(date);setMonth(date.slice(0,7));setEditing({type:'aude-appointment',start:date+'T'+clock(h*60)})}}/>)}{positioned.map(({row,start,end,lane})=><button key={row.id} data-payment={row.paymentState} data-status={row.data.status} className={'opsWeekEvent '+(row.data.status==='취소'?'cancelled':'')} data-kind={row.data.kind} title={clock(start)+' · '+nameOf(row)+' · '+row.data.kind+' · '+row.paymentState} style={{top:(start-firstHour*60)/60*52,height:Math.max(20,(Math.min(end,lastHour*60)-start)/60*52-2),left:`calc(${lane/lanes.length*100}% + 2px)`,width:`calc(${100/lanes.length}% - 4px)`}} onClick={()=>setDetail(row)}><small>{clock(start)}</small><b>{nameOf(row)}</b><span>{row.data.kind}</span></button>)}</div>})}</div></div>}

 </>:<Ledger data={data} account={account} client={clientFilter} month={month} onOpen={(row,refund)=>{setRefundView(refund);setDetail(row)}}/>}
 </>}
 </section>
 {editing&&<OperationForm examOrder={editing.examOrder||editing.row?.data.examOrder} bookingKey={editing.interpret} key={editing.row?.id||editing.type+editing.start} defaultAccount={account} type={editing.type} row={editing.row} start={editing.start} clients={clients} defaultClient={clientFilter} data={data} onClose={()=>setEditing(null)} onSaved={r=>{replace(r);setRefundView(false);setEditing(null);setDetail(r);setNotice((r as OperationRow&{notice?:string}).notice||'기록을 저장했습니다.');}}/>}
 {detail&&!editing&&<OperationDetail onVisit={mode==='calendar'?setDetail:undefined} key={detail.id} row={detail} initialRefund={refundView} data={data} busy={busy} onClose={()=>setDetail(null)} onEdit={()=>{const row=detail.data.type==='aude-charge'?data.appointments.find(a=>a.data.chargeId===detail.id)||detail:detail;setEditing({type:row.data.type,row});}} onAction={(action,fields)=>mutate(detail,action,fields)} onUpdated={replace}/>}
 </main>;
}

function Dialog({title,children,onClose,editor=false}:{editor?:boolean;title:string;children:React.ReactNode;onClose:()=>void}){const closeRef=useRef(onClose);closeRef.current=onClose;useEffect(()=>{const previous=document.activeElement as HTMLElement|null;const dialog=document.querySelector('.opsDialog') as HTMLElement|null;dialog?.querySelector<HTMLButtonElement>('button')?.focus();const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();closeRef.current();}if(e.key==='Tab'&&dialog){const nodes=Array.from(dialog.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href]'));if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}};document.addEventListener('keydown',key);const overflow=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.removeEventListener('keydown',key);document.body.style.overflow=overflow;previous?.focus();};},[]);return <div className="opsBackdrop" onClick={e=>{if(!editor&&e.target===e.currentTarget)onClose()}}><section className="opsDialog" role="dialog" aria-modal="true" aria-label={title}><div className="opsDialogHeading"><h2>{title}</h2><button aria-label="닫기" onClick={onClose}>×</button></div>{children}</section></div>;}
function CostInput({amount,change,label='비용'}:{label?:string;amount:number|string;change:(n:number|string)=>void}){
 const first=useRef(false)
 return <label>{label}<span className="appointmentCost">
  <input required inputMode="numeric" autoComplete="off" placeholder="0"
   value={amount===''?'':Number(amount).toLocaleString('ko-KR')}
   onFocus={e=>{first.current=true;e.currentTarget.select()}}
   onMouseUp={e=>{if(first.current&&e.currentTarget.selectionStart===e.currentTarget.selectionEnd)e.currentTarget.select();first.current=false}}
   onKeyDown={e=>{
    const el=e.currentTarget,pos=el.selectionStart
    if(pos===null||pos!==el.selectionEnd)return
    if(e.key==='Backspace'&&el.value[pos-1]===',')el.setSelectionRange(pos-1,pos-1)
    if(e.key==='Delete'&&el.value[pos]===',')el.setSelectionRange(pos+1,pos+1)
   }}
   onChange={e=>{
    const input=e.currentTarget,raw=input.value,pos=input.selectionStart??raw.length
    const digits=raw.replace(/[,원\s]/g,'')
    if(!/^\d*$/.test(digits)||Number(digits)>1e9)return
    const right=raw.slice(pos).replace(/\D/g,'').length
    change(digits===''?'':Number(digits))
    requestAnimationFrame(()=>{
     let at=input.value.length,left=right
     while(at&&left){if(/\d/.test(input.value[--at]))left--}
     input.setSelectionRange(at,at)
    })
   }}/>
  <span>원</span></span></label>
}
function OperationForm({examOrder,bookingKey="",type,row,start,clients,defaultClient,data,onClose,onSaved,defaultAccount}:{examOrder?:string;bookingKey?:string;type:OperationType;row?:OperationRow;start?:string;clients:Client[];defaultClient:string;defaultAccount:AccountFilter;data:Operations;onClose:()=>void;onSaved:(r:OperationRow)=>void}){
 const nextSessionNo=(clientId:string)=>{const records=data.appointments.filter(r=>r.id!==row?.id&&r.data.clientId===clientId&&r.data.kind==='개인상담'&&!r.data.archived&&!['취소','불참'].includes(r.data.status||''));return Math.max(0,clients.find(c=>c.id===clientId)?.lastSessionNo||0,...records.map(r=>r.data.sessionNo||0))+1;};
 const bill=type==='aude-appointment'?data.charges.find(c=>c.id===row?.data.chargeId):undefined
 const receipt=correctableReceipt(bill?.data)
 const [switching,switchMode]=useState(''),[returnedOn,returnedDate]=useState(seoulDate()),[returnedAt,returnedTime]=useState('')
 async function undoReceipt(mode=''){

  if(!receipt||!row||!bill||busy||dirty)return
  if(mode?!confirm((mode==='returned'?'전액 반환을 기록하고':'오입력 수납을 취소하고')+' 미수납으로 전환할까요? 실제 송금이나 링크 발송은 이루어지지 않아요.'):!confirm(receipt.date+' · '+won(receipt.amount)+' 수납을 오입력으로 처리할까요? 실제 환불은 진행되지 않아요.'))return
  setBusy(true);setError('')
  try{onSaved(await api('PATCH',{action:'void-appointment-receipt',switchMode:mode,date:returnedOn,time:returnedAt,id:row.id,version:row.data.version,chargeVersion:bill.data.version,paymentId:receipt.id,confirmed:true}))}
  catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 const initial={examOrder,paid:false,autoMeet:!row||row.data.meetPlanned===true,meet:row?.data.meet||'',paymentTime:'',depositor:'',paymentDate:seoulDate(), account:row?.data.account||(row?'unknown':defaultAccount==='counselor'?'counselor':'aude'),assessmentKeys:row?.data.assessmentKeys|| (bookingKey?[bookingKey]:[]),clientId:row?.data.clientId||defaultClient,title:row?.data.title||(type==='aude-appointment'?(examOrder?'투사검사 실시':bookingKey?'해석상담':'개인상담'):''),memo:row?.data.memo||'',startAt:row?.data.startAt?seoulLocal(row.data.startAt):start||seoulDate()+'T19:00',duration:row?.data.duration||60,kind:(row?.data.kind==='검사 실시'?'투사검사 실시':row?.data.kind)||(examOrder?'투사검사 실시':bookingKey?'해석상담':'개인상담'),status:row?.data.status||'예약',sessionNo:row?.data.sessionNo||nextSessionNo(row?.data.clientId||defaultClient),chargeId:row?.data.chargeId||'',date:row?.data.date||seoulDate(),amount:row?.data.amount??(examOrder?0:type==='aude-appointment'?counselingFee(examOrder?'투사검사 실시':bookingKey?'해석상담':'개인상담'):type==='aude-charge'?90000:0),category:row?.data.category||'기타'};
 const [form,setForm]=useState({...initial,amount:initial.amount as number|string});const [tests,setTests]=useState<AssessmentEntry[]>([]);const [testsLoading,setTestsLoading]=useState(!!bookingKey);const [testsError,setTestsError]=useState('');
 useEffect(()=>{if(examOrder||type!=='aude-appointment'||!form.clientId){setTests([]);return;}let cancelled=false;setTestsLoading(true);setTestsError('');officeFetch('/api/admin/assessment-hub?schedule=1&clientId='+form.clientId,{cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error);return d;}).then(d=>{if(cancelled)return;
 const entries:AssessmentEntry[]=d.entries;
 setTests(entries);
 if(bookingKey&&form.clientId===defaultClient){
  const group=bookingGroup(entries,bookingKey);
  if(!group.length)throw Error('이미 예약되었거나 진행 중인 검사가 없습니다. 심리검사 목록을 다시 확인해 주세요.');
  setForm(f=>({...f,assessmentKeys:group.map(t=>t.key),duration:interpretationMinutes(group,f.duration),amount:group.some(t=>t.price!==undefined)?0:f.amount}));
 }
 }).catch(e=>{if(!cancelled)setTestsError(e.message);}).finally(()=>{if(!cancelled)setTestsLoading(false);});return()=>{cancelled=true;};},[form.clientId,type]);const [requestId]=useState(()=>crypto.randomUUID());const [busy,setBusy]=useState(false);const [error,setError]=useState('');const dirty=JSON.stringify(form)!==JSON.stringify(initial);
 useEffect(()=>{if(!dirty)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
 function close(){if(!busy&&(!dirty||confirm('저장하지 않은 입력을 버릴까요?')))onClose();}
 function change(key:string,value:string|number){setForm(f=>({...f,[key]:value}));}
 async function submit(e:FormEvent){e.preventDefault();if(busy||switching||bookingKey&&(testsLoading||testsError||!form.assessmentKeys.length))return;setError('');if(type==='aude-appointment'){const proposed={...form,type,startAt:new Date(form.startAt+':00+09:00').toISOString()} as unknown as OperationRow['data'];const conflicts=data.appointments.filter(r=>r.id!==row?.id&&overlaps(proposed,r.data));if(conflicts.length&&!confirm(`같은 시간에 ${conflicts.length}개 예약이 있습니다. 시간을 겹쳐 등록할까요?`))return;}setBusy(true);try{const saved=await api(row?'PATCH':'POST',{type,requestId,...(row?{id:row.id,version:row.data.version,action:'edit'}:{}),...form,...(type==='aude-appointment'?{title:form.kind,sessionNo:form.kind==='개인상담'?form.sessionNo:1}:{}),...(!row&&form.paid&&Number(form.amount)>0&&type==='aude-appointment'&&form.status!=='취소'?{prepayment:{time:form.paymentTime,depositor:form.depositor,date:form.paymentDate}}:{})});if(saved.consentWarning)alert('일정은 저장됐지만 동의서 요청을 확인해 주세요.');if(saved.meetWarning)alert('일정은 저장됐어요. Google Meet 링크는 생성하지 못했어요. 일정 상세에서 계정을 연결하거나 다시 생성할 수 있어요.');onSaved(saved);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <Dialog editor title={type==='aude-appointment'?(row?'일정 수정':'일정 등록'):(row?'수정 · ':'등록 · ')+(type==='aude-charge'?'결제 항목':'지출')} onClose={close}><form className={type==='aude-appointment'?'opsForm bookingEditor':'opsForm'} onSubmit={submit}><fieldset disabled={busy}>
 {type!=='aude-expense'&&<label>내담자<select required value={form.clientId} disabled={!!row||!!bookingKey||!!examOrder} onChange={e=>setForm(f=>({...f,clientId:e.target.value,paid:false,depositor:'',amount:type==='aude-appointment'?counselingFee(f.kind):f.amount,sessionNo:nextSessionNo(e.target.value),assessmentKeys:[]}))}><option value="">내담자를 선택해 주세요</option>{clients.map(c=><option key={c.id} value={c.id}>{c.name} · {c.clientCode}</option>)}</select></label>}
 {type!=='aude-appointment'&&<label>항목<input required maxLength={120} value={form.title} onChange={e=>change('title',e.target.value)} placeholder={type==='aude-charge'?'예: 개인상담 1회 / 기본 성격검사 패키지':'항목 입력'}/></label>}
 {type==='aude-appointment'?<><div className="opsFormGrid"><label>종류<select disabled={!!examOrder} value={form.kind} onChange={e=>setForm(f=>({...f,kind:e.target.value,amount:!row?counselingFee(e.target.value):f.amount,assessmentKeys:e.target.value==='투사검사 실시'?[]:f.assessmentKeys,title:e.target.value,sessionNo:e.target.value==='개인상담'?row?.data.sessionNo||nextSessionNo(f.clientId):1}))}>{appointmentKinds.map(k=><option key={k}>{k}</option>)}</select></label>{form.kind==="개인상담"&&<label>회기<input readOnly value={form.sessionNo+"회기"}/></label>}</div>
 <div className="bookingSchedule">
  <label>일정<input required type="datetime-local" min="2000-01-01T00:00" max="2100-12-31T23:59" value={form.startAt} onChange={e=>change('startAt',e.target.value)}/></label>
  <label>소요 시간
   <span className="bookingMinutes">
    <input required type="number" aria-label="소요 시간(분)" inputMode="numeric" min={10} max={480} step={1}
     value={form.duration||''} onFocus={e=>e.currentTarget.select()} onChange={e=>change('duration',Number(e.currentTarget.value))}/>
    <span aria-hidden="true">분</span>
   </span>
  </label>
 </div>
 {form.clientId&&['개인상담','해석상담'].includes(form.kind)&&(form.kind==='해석상담'||tests.length>0||form.assessmentKeys.length>0)&&<section className="opsSessionHistory"><b>{form.kind==='개인상담'?'검사 해석 포함 · 선택':'이번에 해석할 검사 · '+form.assessmentKeys.length+'건'}</b>{testsLoading?<p>검사 목록을 불러오는 중…</p>:testsError?<p role="alert">{testsError}</p>:<>{tests.filter(t=>(!t.deletedAt&&(!t.appointmentId||t.appointmentId===row?.id)&&t.status!=='해석 완료'&&(!!t.orderId||t.status!=='검사 대기'))||form.assessmentKeys.includes(t.key)).map(t=><label key={t.key} style={{display:'flex',alignItems:'center',gap:8,marginTop:10}}><input style={{width:'auto'}} type="checkbox" checked={form.assessmentKeys.includes(t.key)} onChange={e=>{
 const checked=e.target.checked
 setForm(f=>{
  const grouped=!row&&f.kind==='해석상담'&&t.orderId
  const keys=grouped?tests.filter(x=>x.orderId===t.orderId&&!x.deletedAt&&!x.appointmentId&&x.status!=='해석 완료').map(x=>x.key):[t.key]
  const assessmentKeys=checked?Array.from(new Set([...f.assessmentKeys,...keys])):f.assessmentKeys.filter(k=>!keys.includes(k))
  const picked=tests.filter(x=>assessmentKeys.includes(x.key))
  if(row||f.kind!=='해석상담')return {...f,assessmentKeys}
  return {...f,assessmentKeys,duration:interpretationMinutes(picked,60),amount:picked.some(x=>x.price!==undefined)?0:assessmentKeys.length?f.amount:counselingFee(f.kind)}
 })
}}/>{t.testName} · {t.date||'날짜 미입력'}{t.deletedAt?' · 삭제된 기록':''}</label>)}{!tests.length&&<p>내담자 화면에서 검사 기록을 먼저 추가해 주세요.</p>}</>}</section>}
 <div className="meetBooking"><div className="meetBookingHeader"><span><Video size={18}/> Google Meet</span><a href="https://www.audecounseling.com/admin/meet" target="_blank" rel="noreferrer">계정 연결</a></div>
 <label className="meetAuto"><input type="checkbox" checked={form.autoMeet&&!form.meet} disabled={!!form.meet} onChange={e=>setForm(f=>({...f,autoMeet:e.target.checked}))}/> 회의 링크 자동 생성</label>
 {row?.data.meet?<label>화상회의 링크<input type="url" placeholder="https://meet.google.com/abc-defg-hij" value={form.meet} onChange={e=>change('meet',e.target.value)}/></label>:<details><summary>링크 직접 입력</summary><input aria-label="화상회의 링크" type="url" placeholder="https://meet.google.com/abc-defg-hij" value={form.meet} onChange={e=>change('meet',e.target.value)}/></details>}
 </div>
 <CostInput amount={form.amount} change={amount=>setForm(f=>({...f,amount,paid:amount===0?false:f.paid}))}/>
 {receipt&&<div className="bookingTransfer">
  <div>수납 완료 · {won(receipt.amount)} <small>{receipt.date} · {paymentLabel(receipt)}</small></div>
  {row?.data.status==='예약'&&bill&&!bill.data.archived&&(bill.data.amount||0)>=1000&&paymentMethods.slice(0,2).some(m=>m===receipt.method)&&
  <button type="button" disabled={dirty||busy} onClick={()=>switchMode(switching?'':'select')}>{switching?'변경 닫기':'결제 방식 변경 · 페이앱'}</button>}
  {switching?<div className="transferChange">
   <label>기존 입금<select value={switching} onChange={e=>switchMode(e.target.value)}>
   <option value="select" disabled>선택해 주세요</option><option value="error">입금 없이 잘못 등록했어요</option><option value="returned">입금액을 전부 돌려줬어요</option></select></label>
   {switching==='returned'&&<div className="transferDates"><label>반환일<input type="date" min={receipt.date} max={seoulDate()} value={returnedOn} onChange={e=>returnedDate(e.target.value)}/></label><label>반환 시간<input type="time" value={returnedAt} onChange={e=>returnedTime(e.target.value)}/></label></div>}
   <small>기록만 변경돼요. 결제 링크는 다음 화면에서 직접 발송해 주세요.</small>
   <button className="opsPrimary" type="button" disabled={busy||dirty||switching==='select'||switching==='returned'&&(!returnedAt||!returnedOn)} onClick={()=>undoReceipt(switching)}>미수납으로 전환</button>
  </div>:<button type="button" disabled={dirty||busy} onClick={()=>undoReceipt()}>수납 되돌리기</button>}
  {dirty&&<small>수정한 내용을 먼저 저장해 주세요.</small>}
 </div>}
 {!row&&Number(form.amount)>0&&<div className="bookingTransfer">
  <label><input type="checkbox" checked={form.paid} onChange={e=>setForm({...form,paid:e.target.checked,
    paymentTime:form.paymentTime||seoulLocal(new Date().toISOString()).slice(11),
    depositor:form.depositor||clients.find(c=>c.id===form.clientId)?.name||''})}/>계좌이체로 입금받았어요</label>
  {form.paid&&<>
   <div className="transferDates">
    <label>입금일<input type="date" required max={seoulDate()} value={form.paymentDate} onChange={e=>change('paymentDate',e.target.value)}/></label>
    <label>입금 시간<input type="time" required value={form.paymentTime} onChange={e=>change('paymentTime',e.target.value)}/></label>
   </div>
   <label>입금자명<input required maxLength={60} value={form.depositor} onChange={e=>change('depositor',e.target.value)}/></label>
   <div className="transferSum"><span>이성민 계좌 · 수납액</span><strong>{won(Number(form.amount))}</strong></div>
  </>}
 </div>}</>:<><div className="opsFormGrid"><label>{type==='aude-charge'?'결제 항목 등록일':'지출일'}<input required type="date" min="2000-01-01" max="2100-12-31" value={form.date} onChange={e=>change('date',e.target.value)}/></label><label>{type==='aude-charge'?'받을 금액':'지출 금액'} · 원<input required type="number" min={0} max={1000000000} step={1} value={form.amount} onChange={e=>change('amount',Number(e.target.value))}/></label></div>{type==='aude-expense'?<><label>출금 계좌<select required value={form.account} onChange={e=>change('account',e.target.value)}><option value="aude">아우데 계좌</option><option value="counselor">이성민 계좌</option><option value="unknown">미지정 · 과거 기록</option></select></label><label>분류<select value={form.category} onChange={e=>change('category',e.target.value)}>{expenseCategories.map(k=><option key={k}>{k}</option>)}</select></label><p className="opsMuted">저장 후 지출 상세 화면에서 영수증을 첨부할 수 있습니다.</p></>:null}</>}
 <label>메모<textarea rows={4} maxLength={2000} value={form.memo} onChange={e=>change('memo',e.target.value)}/></label></fieldset>{error&&<p className="opsError" role="alert">{error}</p>}<div className="opsFormActions"><button type="button" disabled={busy} onClick={close}>닫기</button><button className="opsPrimary" disabled={busy||!!switching||!!bookingKey&&!form.assessmentKeys.length||(form.kind==="해석상담"||form.assessmentKeys.length>0)&&(testsLoading||!!testsError)||!form.title.trim()||(type!=='aude-expense'&&!form.clientId)}>{busy?'저장 중…':type==='aude-appointment'?(row?'변경 저장':'일정 등록'):'저장'}</button></div></form></Dialog>;
}
import ReceiptPanel from "./ReceiptPanel"
import PayAppPanel from './PayAppPanel'
function AppointmentToolbar({name,id,disabled,edit}:{name?:string;id?:string;disabled:boolean;edit:()=>void}){
 const [open,setOpen]=useState(false)
 const wrapper=useRef<HTMLDivElement>(null),toggle=useRef<HTMLButtonElement>(null)
 useEffect(()=>{
  if(!open)return
  function outside(e:PointerEvent){if(!wrapper.current?.contains(e.target as Node))setOpen(false)}
  document.addEventListener('pointerdown',outside)
  return ()=>document.removeEventListener('pointerdown',outside)
 },[open])
 return <div className="visitToolbar">
  <strong>{name}</strong>
  <button type="button" disabled={disabled} onClick={edit}><Pencil size={14}/>수정</button>
  {id&&<div ref={wrapper} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}
   onKeyDown={e=>{if(open&&e.key==='Escape'){e.preventDefault();e.stopPropagation();setOpen(false);toggle.current?.focus()}}}>
   <button type="button" ref={toggle} aria-label="내담자 더보기" title="더보기" aria-expanded={open} onClick={()=>setOpen(!open)}><Ellipsis size={19}/></button>
   {open&&<nav aria-label="내담자 바로가기">
    <Link href={'/admin/clients?client='+id}><UserRound size={16}/>내담자 기록</Link>
    <Link href={'/admin/calendar?client='+id}><CalendarDays size={16}/>내담자 일정</Link>
    <Link href={'/admin/finance?client='+id}><Wallet size={16}/>내담자 수납</Link>
   </nav>}
  </div>}
 </div>
}
export function OperationDetail({onVisit,row,initialRefund=false,data,busy,onClose,onEdit,onAction,onUpdated}:{onVisit?:(r:OperationRow)=>void;row:OperationRow;initialRefund?:boolean;data:Operations;busy:boolean;onClose:()=>void;onEdit:()=>void;onAction:(action:string,fields?:object)=>Promise<void>;onUpdated:(r:OperationRow)=>void}){
 const noteLock=useRef<'busy'|'dirty'|'clean'>('clean')
 const [info,setInfo]=useState(false)
 
 const linked=data.charges.find(c=>c.id===row.data.chargeId);
 const [deciding,decide]=useState(!!row.cancelRequest)
 const protection=correctableReceipt(linked?.data)?'잘못 입력한 수납은 수정에서 되돌릴 수 있어요.':linked?.data.payments?.some(p=>!p.voided||!manualReceipt(p))?'수납 이력이 있는 일정은 삭제할 수 없어요.':
 payappPending(linked?.data)?'페이앱 결제 요청을 먼저 확인해 주세요.':
 row.data.assessmentKeys?.length||row.data.examOrder?'검사와 연결된 일정은 삭제할 수 없어요.':
 row.cancelRequest?'내담자의 취소 요청을 먼저 처리해 주세요.':''; const d=row.data;const [payment,setPayment]=useState<'receipt'|'refund'|null>(null);const [uploadBusy,setUploadBusy]=useState(false);const [error,setError]=useState('');const [notice,setNotice]=useState('');
 function close(){if(!busy&&!uploadBusy&&(!(payment||document.querySelector(".refundSheet,.receiptBox form,.decision form:has(input:checked),.decision form:has(input[name=amount])"))||confirm('작성 중인 입출금 입력을 버리고 닫을까요?')))onClose();}
 async function act(action:string,fields:object={}){setError('');try{await onAction(action,fields);if(action==='meet-link')setNotice('회의 링크를 생성했어요.');if(action==='cancel-receipt'){setPayment(null);setNotice('수납을 취소하고 미수납으로 되돌렸습니다.');}if(action==='archive'){setPayment(null);setNotice(fields&&'archived' in fields&&fields.archived?'수납 항목을 취소했습니다.':'기록을 복원했습니다.');}}catch(e){setError((e as Error).message);if(action==='appointment-status')throw e;}}
 async function upload(file:File){if(uploadBusy)return;setUploadBusy(true);setError('');try{if(file.size>4194304)throw new Error('영수증은 4MB 이하로 첨부해 주세요.');const f=new FormData();f.set('id',row.id);f.set('file',file);const r=await officeFetch('/api/admin/receipts',{method:'POST',body:f}),result=await r.json();if(!r.ok)throw new Error(result.error);onUpdated(result);setNotice('영수증을 첨부했습니다.');}catch(e){setError((e as Error).message);}finally{setUploadBusy(false);}}
 const completed=!!onVisit&&d.type==='aude-appointment'&&d.kind==='개인상담'&&d.status==='완료'&&!!d.clientId&&!!d.startAt
 function leave(){
  if(noteLock.current==='busy'||(noteLock.current==='dirty'&&!confirm('저장하지 않은 회기 기록을 버릴까요?')))return false
  noteLock.current='clean';return true
 }
 const tabs=<div className="visitTabs"><button aria-pressed={!info} onClick={()=>setInfo(false)}>회기 기록</button><button aria-pressed={info} onClick={()=>{if(leave())setInfo(true)}}>일정 상세</button></div>
 if(completed&&!info){
  const current=row
  return <Dialog title={row.data.clientName+' · 개인상담'} onClose={()=>{if(leave())close()}}>{tabs}<VisitNotes key={current.id} row={current} rows={data.appointments} move={onVisit!} leave={leave} lock={v=>{noteLock.current=v}}/></Dialog>
 }
 if(row.id.startsWith('preview-')){
  const charge=d.type==='aude-charge'?d:linked?.data
  return <Dialog title={d.title} onClose={close}>{completed&&tabs}<h3>{d.status} · {d.startAt&&seoulLocal(d.startAt).replace('T',' ')}</h3><p>{d.memo}</p>
   {charge&&!chargeTotals(charge).refunded&&charge.payments?.map(p=><p key={p.id}>{p.date} · {p.memo} · {won(p.amount)}</p>)}
   <RefundSummary charge={charge}/><small>테스트 전용 · 실제 수납과 매출에 반영되지 않습니다.</small></Dialog>
 }
 if(d.type==='aude-charge')return <Dialog title={d.title} onClose={close}><ReceiptPanel row={row} data={data} busy={busy||uploadBusy} lock={setUploadBusy} onEdit={onEdit} action={onAction} update={onUpdated} patch={api} initialRefund={initialRefund} receive={done=><PaymentForm row={row} onClose={()=>done()} onSaved={r=>{onUpdated(r);done(r)}}/>}/></Dialog>
 return <Dialog title={d.title} onClose={close}>{completed&&tabs}<div className="opsDetail">{d.type==='aude-appointment'?<AppointmentToolbar name={d.clientName} id={d.clientId} disabled={busy||uploadBusy} edit={onEdit}/>:<div className="opsDetailActions"><button disabled={busy||uploadBusy} onClick={onEdit}>수정</button></div>}{error&&<p className="opsError" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 {d.type==='aude-appointment'?<><div className="visitSummary">
 <span>{d.kind}{d.kind==='개인상담'?' · '+(d.sessionNo||1)+'회기':''} · <b className="visitState" data-payment={calendarState(d,linked?.data)}>{calendarState(d,linked?.data)}</b></span>
 <strong>{new Date(d.startAt!).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'long'})}</strong>
 <div>{seoulLocal(d.startAt!).slice(11)} – {seoulLocal(new Date(Date.parse(d.startAt!)+(d.duration||60)*60000).toISOString()).slice(11)} · {d.duration}분</div>
 {!!d.assessmentKeys?.length&&<small>연결된 검사 {d.assessmentKeys.length}개</small>}
 {d.status==='예약'&&(d.meet&&/^https:\/\/meet\.google\.com\//.test(d.meet)?<a className="meetJoin" href={d.meet} target="_blank" rel="noreferrer"><Video size={17}/> Google Meet 입장 ↗</a>:Date.parse(d.startAt!)+(d.duration||60)*60000>Date.now()&&<div className="meetMissing"><button disabled={busy||uploadBusy} onClick={()=>void act('meet-link')}><Video size={16}/> 회의 링크 생성</button><a href="https://www.audecounseling.com/admin/meet" target="_blank" rel="noreferrer">계정 연결</a></div>)}
 </div>
 {!linked?.data.payapp&&<div className="visitPrice"><b>{d.amount?won(d.amount):'무료 상담'}</b><span>{linked&&d.amount?chargeStatus(linked.data):''}{linked?.data.archived&&chargeTotals(linked.data).net>0?' · 순수납 '+won(chargeTotals(linked.data).net):''}</span></div>}
 <RefundSummary charge={linked?.data}/>
 {linked&&!payment&&(!deciding||!!linked.data.refundRequest||!!linked.data.archived||payappPending(linked.data))&&<PayAppPanel transfer={!deciding?()=>setPayment('receipt'):undefined} personal={d.kind==='개인상담'} row={linked} visit={row} busy={busy||uploadBusy} lock={setUploadBusy} update={onUpdated}/>}
 {linked&&!deciding&&!linked.data.payapp&&chargeTotals(linked.data).due>0&&payment&&<PaymentForm row={linked} onClose={()=>setPayment(null)} onSaved={r=>{onUpdated(r);setPayment(null)}}/>}
 {row.cancelRequest&&<div className="opsMemo"><strong>내담자 취소 요청 · {seoulLocal(row.cancelRequest.at).replace('T',' ')}</strong><p>{row.cancelRequest.reason||'사유 미입력'}</p></div>}{d.status==='예약'&&payappPending(linked?.data)&&<small>결제 요청의 상태를 먼저 확인한 후 일정을 처리할 수 있어요.</small>}{d.status==='예약'&&!payment&&!linked?.data.refundRequest&&!payappPending(linked?.data)&&<AppointmentActions decide={decide} update={onUpdated} lock={setUploadBusy} row={row} charge={data.charges.find(c=>c.id===d.chargeId)} busy={busy||uploadBusy} act={act}/>}</>:<><dl> {d.stockPurchase&&<><dt>검사지</dt><dd>{d.stockPurchase.name} · {d.stockPurchase.quantity}개 · {d.purchaseMethod}</dd></>}<dt>날짜·분류</dt><dd>{d.date} · {d.category}</dd><dt>출금 계좌</dt><dd>{accountLabel(expenseAccount(d))}</dd><dt>지출 금액</dt><dd>{won(d.amount||0)}</dd><dt>상태</dt><dd>{d.archived?'취소 (집계 제외)':'유효'}</dd></dl><h3>영수증</h3><p className="opsMuted">PDF · JPG · PNG · WebP / 4MB</p>{(d.attachments||[]).map(a=><a className="opsAttachment" key={a.id} href={`/api/admin/receipts?id=${row.id}&attachment=${a.id}`}>{a.name} ↓ <small>{Math.ceil(a.size/1024)}KB</small></a>)}{!d.archived&&<label><Attachment caption={uploadBusy?'첨부 중…':'영수증 첨부'} accept="application/pdf,image/jpeg,image/png,image/webp" disabled={busy||uploadBusy||(d.attachments?.length||0)>=10} onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file);e.target.value='';}}/></label>}</>}
 {d.memo&&<div className="opsMemo"><h3>메모</h3><p>{d.memo}</p></div>}{d.type==='aude-expense'&&<button className="opsDanger" disabled={busy||uploadBusy} onClick={()=>{if(confirm(d.stockPurchase?(d.archived?'구매와 재고를 복원할까요?':'구매를 취소하고 재고도 차감할까요?'):d.archived?'취소된 기록을 복원할까요?':'이 항목을 취소 처리할까요? 기록은 보존되고 집계에서 제외됩니다.'))void act('archive',{archived:!d.archived});}}>{d.archived?'취소 복원':'항목 취소'}</button>}
 {d.type==='aude-appointment'&&<div className="appointmentDelete">
  <button type="button" disabled={busy||uploadBusy||!!protection} onClick={()=>{
   if(confirm(d.clientName+' · '+seoulLocal(d.startAt!).replace('T',' ')+' 일정을 삭제할까요?\n연결된 미수납 항목도 함께 숨겨집니다.'))void act('delete')
  }}><Trash2 size={15}/>삭제</button>
  {protection&&<small>{protection}</small>}
 </div>}
 {d.type!=='aude-appointment'&&<button type="button" className="eraseRecord"  disabled={busy||uploadBusy} onClick={()=>{if(confirm(d.title+' · '+won(d.amount||0)+' 기록과 해당 입출금 내역을 영구 삭제할까요? 복구할 수 없으며 실제 환불은 되지 않습니다.'))void act('delete')}}>기록 완전 삭제</button>}
 </div></Dialog>;
}
function PaymentForm({row,onClose,onSaved}:{row:OperationRow;onClose:()=>void;onSaved:(r:OperationRow)=>void}){
 const t=chargeTotals(row.data)
 const [amount,setAmount]=useState<number|string>(t.due),[id]=useState(()=>crypto.randomUUID())
 const [busy,setBusy]=useState(false),[error,fail]=useState('')
 return <form className="opsPaymentForm opsForm" onSubmit={async e=>{
  e.preventDefault();if(busy)return
  const fields=Object.fromEntries(new FormData(e.currentTarget))
  setBusy(true)
  try{onSaved(await api('PATCH',{...fields,id:row.id,version:row.data.version,action:'payment',paymentId:id,direction:'receipt',amount:Number(amount),method:paymentMethods[1],evidence:'확인 필요'}))}
  catch(e){fail((e as Error).message)}finally{setBusy(false)}
 }}>
 <h3>이성민 계좌 입금</h3><fieldset disabled={busy}>
 <CostInput label="입금액" amount={amount} change={setAmount}/>
 <div className="opsFormGrid"><label>입금일<input type="date" name="date" defaultValue={seoulDate()} max={seoulDate()} required/></label>
 <label>입금 시간<input type="time" name="time" defaultValue={seoulLocal(new Date().toISOString()).slice(11)} required/></label></div>
 <label>입금자명<input required name="depositor" maxLength={60} defaultValue={row.data.clientName}/></label>
 <label>메모<input name="memo" maxLength={1000}/></label></fieldset>
 {error&&<p role="alert">{error}</p>}<div className="opsFormActions"><button disabled={busy} type="button" onClick={onClose}>닫기</button><button className="opsPrimary" disabled={busy||!Number(amount)||Number(amount)>t.due}>입금 기록 저장</button></div></form>
}

function AppointmentActions({row,charge,busy,act,lock,update,decide}:{decide:(v:boolean)=>void;row:OperationRow;charge?:OperationRow;busy:boolean;act:(a:string,f?:object)=>Promise<void>;lock:(v:boolean)=>void;update:(r:OperationRow)=>void}){
 const [status,setStatus]=useState(row.cancelRequest?'취소':''),[choice,choose]=useState(''),[id]=useState(()=>crypto.randomUUID())
 const {net,received}=charge?chargeTotals(charge.data):{net:0,received:0}
 const f=useRefund(received,net),manual=choice==='refund'&&!charge?.data.payapp
 const receipt=charge?.data.payments?.filter(p=>p.direction==='receipt'&&!p.voided&&!p.switched).at(-1)
 const personal=row.data.kind==='개인상담'
 const start=Date.parse(row.data.startAt!), duration=row.data.duration||60
 const [now,setNow]=useState(()=>Date.now())
 useEffect(()=>{
   let timer:number
   function refresh(){
     clearTimeout(timer)
     const time=Date.now()
     setNow(time)
     const next=Math.min(...['완료','불참'].map(v=>visitActionTime(start,duration,v)).filter(t=>t>time))
     if(Number.isFinite(next))timer=window.setTimeout(refresh,Math.min(next-time,2147483647))
   }
   refresh()
   document.addEventListener('visibilitychange',refresh)
   return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',refresh)}
 },[start,duration])
 return <div className="decision">
 <div className="switcher visitActions" role="group" aria-label="일정 처리">{['완료','취소','불참'].map(v=>{
   const hint=visitActionHint(start,duration,v,now)
   return <button type="button" key={v} title={hint||undefined} disabled={busy||!!hint} aria-pressed={status===v} onClick={()=>{setStatus(status===v?'':v);decide(status!==v&&v!=='완료');choose('')}}>{v==='완료'?<CircleCheck size={17}/>:v==='취소'?<CalendarX2 size={17}/>:<UserRoundMinus size={17}/>}{v==='완료'?'상담 완료':v==='취소'?'일정 취소':v}</button>})}</div>
 {status==='완료'?<button className="opsPrimary" disabled={busy||!!visitActionHint(start,duration,status,now)} onClick={()=>void act('appointment-status',{status,chargeVersion:charge?.data.version}).catch(()=>{})}>완료 확정</button>:status&&<>
 {net>0&&<div className="switcher"><button disabled={busy} aria-pressed={choice==='refund'} onClick={()=>choose('refund')}>환불 후 {status}</button><button disabled={busy} aria-pressed={choice==='keep'} onClick={()=>choose('keep')}>환불 없이 {status}</button></div>}
 {choice==='refund'&&charge?.data.payapp?<PayAppPanel row={charge} personal={personal} busy={busy} lock={lock} update={update} status={status} visit={row} back={()=>choose('')}/>:
 (!net||choice)&&<form className="opsForm" onSubmit={e=>{
  e.preventDefault()
  if(busy||manual&&!f.valid)return
  const fields=Object.fromEntries(new FormData(e.currentTarget))
  if(choice==='keep'&&!confirm(won(net)+'을 환불하지 않고 '+status+' 처리할까요?'))return
  void act('appointment-status',{status,chargeVersion:charge?.data.version,retainPayment:!!choice,...(manual?{refund:{...fields,paymentId:id,method:receipt?.method,basis:f.basis,amount:f.amount,confirmed:fields.confirmed==='on'}}:{})}).then(()=>decide(false)).catch(()=>{})
 }}>
 {manual&&<><RefundFields f={f} manual personal={personal} min={receipt?.date}/>
 <label className="verify" key={f.amount}><input type="checkbox" name="confirmed" required/> {receipt&&paymentLabel(receipt)} · 실제 환불을 완료했어요.</label></>}
 <div className="opsFormActions"><button type="button" onClick={()=>{setStatus('');decide(false)}}>닫기</button><button disabled={busy||manual&&!f.valid} className="opsPrimary">{manual?won(f.amount)+' 환불 기록 및 ':''}{status} 확정</button></div></form>}
 </>}
 </div>
}

const dotLabels=['결제 대기','예약','완료','취소']
function overviewState(visit:OperationRow['data'],bill?:OperationRow['data']){
 if(visit.status==='취소'||visit.status==='불참')return '취소'
 if(visit.status==='완료')return '완료'
 const fee=bill?.amount??visit.amount??0
 return fee>0&&(!bill||chargeTotals(bill).due>0)?'결제 대기':'예약'
}
function dotState(row:OperationRow){return row.paymentState||'예약'}
function monthDots(rows:OperationRow[],highlight:string){
 if(!highlight)return firstVisits(rows)
 const hits=rows.filter(r=>dotState(r)===highlight)
 return hits.slice(0,3).concat(firstVisits(rows.filter(r=>dotState(r)!==highlight))).slice(0,3)
}
const MonthDay=memo(function MonthDay({date,selected,today,holiday,weekend,rows=[],highlight,select,create}:{
 date:string;selected:boolean;today:boolean;holiday?:string;weekend:boolean;rows?:OperationRow[]
 highlight:string;select:(date:string)=>void;create:(date:string)=>void
}){
 const summary=dotLabels.map(label=>{
   const count=rows.filter(r=>dotState(r)===label).length
   return count?label+' '+count+'건':''
 }).filter(Boolean).join(', ')
 const label=[date,holiday,'일정 '+rows.length+'건',summary].filter(Boolean).join(' · ')
 return <button className="dotDate" aria-label={label} title={label} aria-pressed={selected}
   aria-current={today?'date':undefined} data-red={weekend||!!holiday} onClick={()=>select(date)} onDoubleClick={()=>create(date)}>
   <span>{Number(date.slice(-2))}</span>
   <span className="dotLine" aria-hidden="true">
     {monthDots(rows,highlight).map(r=><i key={r.id} data-payment={dotState(r)} data-muted={!!highlight&&dotState(r)!==highlight}/>)}
     {rows.length>3&&<small>+{rows.length-3}</small>}
   </span>
 </button>
})
