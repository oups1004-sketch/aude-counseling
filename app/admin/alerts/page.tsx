import {admin} from '../../lib/tat'
import {redirect} from 'next/navigation'
import {templates,wanted} from './templates'
import './alerts.css'
import AlertTemplates from './AlertTemplates'
export const dynamic='force-dynamic'
const labels:Record<string,string>={APPROVED:'승인',INSPECTING:'검수 중',PENDING:'검수 대기',REJECTED:'반려'}
export default async function Page(){
 if(!await admin())redirect('/admin')
 const {rows,error}=await templates()
 const items=[...rows.values()]
 const missing=wanted.filter(n=>!items.some(t=>t.name===n))
 return <main className="audeAlerts">
 <header><h1>알림 관리</h1></header>
 <p>아우데심리상담센터 · 카카오 알림톡</p>
 {error&&<p role="alert">{error}</p>}
 {!!items.length&&<section>{['APPROVED','INSPECTING','PENDING','REJECTED'].map(s=><div key={s}>{labels[s]} <strong>{items.filter(t=>t.status===s).length}</strong></div>)}</section>}
 <AlertTemplates items={items}/>
 {!!missing.length&&<footer><strong>{error?'조회되지 않은 항목':'목록에서 이름이 일치하지 않는 항목'}</strong><p>{missing.join(' · ')}</p></footer>}
 </main>
}
