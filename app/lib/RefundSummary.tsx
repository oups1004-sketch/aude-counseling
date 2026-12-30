import {chargeTotals,won,type Operation} from './operations-model'

export default function RefundSummary({charge}:{charge?:Operation}){
 if(!charge)return null
 const {received,refunded,net}=chargeTotals(charge)
 if(!refunded)return null
 const date=charge.payments?.filter(p=>!p.voided&&p.direction==='refund').map(p=>p.date).sort().at(-1)
 return <div style={{display:'grid',gap:6,padding:'12px 15px',borderRadius:12,background:'#f2f5ef',color:'#354a39',fontSize:14,marginBlock:10,fontVariantNumeric:'tabular-nums'}}>
  <div style={{display:'flex',justifyContent:'space-between',flexWrap:'wrap',gap:6}}><strong>{net===0?'전액':'부분'} 환불 완료</strong><strong>{won(refunded)}</strong></div>
  <span style={{fontSize:13}}>결제 {won(received)} · 환불 후 결제액 {won(net)}</span>
  {date&&<span style={{fontSize:12}}>최근 환불일 {date}</span>}
 </div>
}
