'use client'
import OfficeSegments from './OfficeSegments'
import {useState,useMemo} from 'react'
import {Search,ChevronRight} from 'lucide-react'
import {accountLabel,expenseAccount,paymentAccount,paymentLabel,chargeTotals,seoulDate,won,type Operations,type OperationRow,type AccountFilter,monthTotals} from '../lib/operations-model'
import './ledger.css'
import './receipt.css'
type Kind='미수납'|'수납'|'환불'|'지출'|'취소'
type Line={batch?:string;row:OperationRow;date:string;kind:Kind;method:string;amount:number;id:string;label:string}
export function transactions(data:Operations,month:string,account:AccountFilter,unpaid=false){
 const result:Line[]=[]
 const appointments=new Map(data.appointments.map(a=>[a.data.chargeId,a.data]))
 for(const row of data.charges){
  const d=row.data,a=appointments.get(row.id)
  const date=a?.startAt?seoulDate(a.startAt):d.date||seoulDate(row.created_at)
  const label=[d.clientName,a?.kind||d.title,a?.kind==='개인상담'&&a.sessionNo?a.sessionNo+'회기':''].filter(Boolean).join(' · ')
  const due=chargeTotals(d).due
  if(due&&(unpaid||account==='all'&&date.startsWith(month)))result.push({row,date,kind:'미수납',method:'—',amount:due,id:row.id,label})
  if(unpaid)continue
  if(d.archived&&d.archiveSource!=='appointment'&&date.startsWith(month)&&account==='all')result.push({row,date,kind:'취소',method:'청구',amount:0,id:row.id,label})
  for(const p of d.payments||[]){
   if(p.voidedAt&&p.voided&&seoulDate(p.voidedAt).startsWith(month)&&(account==='all'||paymentAccount(p)===account))result.push({row,date:seoulDate(p.voidedAt),kind:'취소',amount:0,method:'수납 취소',id:row.id+p.id,label})
   if(p.voided||!p.date.startsWith(month)||account!=='all'&&paymentAccount(p)!==account)continue
   result.push({row,batch:p.batchId,date:p.date,kind:p.direction==='receipt'?'수납':'환불',amount:p.amount,method:paymentLabel(p),id:row.id+p.id,label})
  }
 }
 if(!unpaid)for(const row of data.expenses){
  const d=row.data
  if(!d.date?.startsWith(month)||account!=='all'&&expenseAccount(d)!==account)continue
  result.push({row,date:d.date,kind:d.archived?'취소':'지출',amount:d.amount||0,method:accountLabel(expenseAccount(d)),id:row.id,label:[d.title,d.category].filter(Boolean).join(' · ')})
 }
 return result.sort((a,b)=>b.date.localeCompare(a.date)||b.row.created_at.localeCompare(a.row.created_at))
}
export default function Ledger({data,month,client,account,onOpen}:{data:Operations;month:string;client:string;account:AccountFilter;onOpen:(row:OperationRow,refund:boolean)=>void}){
 const [tab,set]=useState('전체 내역'),[q,search]=useState('')
 const scoped=useMemo(()=>client?{...data,expenses:[],charges:data.charges.filter(r=>r.data.clientId===client)}:data,[data,client])
 const totals=useMemo(()=>monthTotals(scoped,month,account),[scoped,month,account])
 const unpaid=tab==="미수납"
 const needle=q.trim().toLowerCase()
 const lines=useMemo(()=>transactions(scoped,month,account,unpaid),[scoped,month,account,unpaid])
 const visible=lines.filter(l=>(tab==='전체 내역'||l.kind===tab||tab==='지출'&&l.row.data.type==='aude-expense')&&[l.label,l.method,l.row.data.memo].join(' ').toLowerCase().includes(needle))
 const groups=new Map<string,Line[]>()
 for(const l of visible){
  const key=tab==='환불'&&l.batch?l.row.data.clientId+'/'+l.batch:l.id
  if(!groups.has(key))groups.set(key,[])
  groups.get(key)!.push(l)
 }
 const line=(l:Line)=><button className="ledgerRow" key={l.id} data-kind={l.kind} onClick={()=>onOpen(l.row,l.kind==='환불')}>
 <time>{l.date.slice(tab==='미수납'?2:5).replaceAll('-','.')}</time>
 <span className="ledgerName">{l.label}</span><span className="ledgerMethod">{l.method}</span>
 <em>{l.kind}</em><strong>{l.kind==='취소'?'—':(l.kind==='수납'?'+':l.kind==='환불'||l.kind==='지출'?'−':'')+won(l.amount)}</strong><ChevronRight size={15}/></button>
 return <section className="ledger">
 <section className="netHero"><span>{Number(month.slice(5))}월 순수납액</span><strong>{won(totals.net)}</strong><div>총수납 {won(totals.received)}　·　환불 {won(totals.refunded)}</div></section>
 <div className="balanceLine">{[['지출',totals.spent],['수지차액',totals.balance],['미수납',totals.due]].map(([title,amount])=><div key={title}><span>{title}{title==='미수납'&&<small>전체 기간</small>}{title==='수납'&&!!totals.refunded&&<small>환불 반영</small>}</span><strong>{won(Number(amount))}</strong></div>)}</div>
 <div className="ledgerBar"><OfficeSegments className="financeSegments" aria-label="수납 및 지출 내역">{['전체 내역','미수납','수납','환불','지출'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>set(t)}>{t}{t==='미수납'&&totals.unpaidCount>0&&<small>{totals.unpaidCount}</small>}</button>)}</OfficeSegments>
 <div className="peopleSearch"><Search size={17}/><input aria-label="이름, 항목 검색" placeholder="이름, 항목 검색" value={q} onChange={e=>search(e.target.value)}/>{q&&<button onClick={()=>search('')} aria-label="지우기">×</button>}</div></div>
 {tab==='미수납'&&<p className="ledgerCaption">전체 기간 · 계좌 지정 전</p>}
 <div className="ledgerTable"><div className="ledgerRow ledgerHead"><span>날짜</span><span>내역</span><span>결제수단</span><span>상태</span><span>금액</span></div>
 {!visible.length&&<p>{client&&tab==='지출'?'전체 내담자를 선택하면 지출이 표시됩니다.':'내역 없음'}</p>}
 {Array.from(groups,([key,items])=>items.length===1?line(items[0]):<details className="batch" key={key}><summary>{items[0].date} · {items[0].row.data.clientName} · 환불 {items.length}건 <strong>−{won(items.reduce((a,b)=>a+b.amount,0))} ⌄</strong></summary>{items.map(line)}</details>)}</div>
 </section>
}
