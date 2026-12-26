import {admin} from '../../lib/tat'
import {redirect} from 'next/navigation'
import {templates,wanted} from './templates'
import './alerts.css'
export const dynamic='force-dynamic'
const labels:Record<string,string>={APPROVED:'승인',INSPECTING:'검수 중',PENDING:'검수 대기',REJECTED:'반려'}
export default async function Page(){
 if(!await admin())redirect('/admin')
 const {rows,error}=await templates()
 const items=[...rows.values()]
 const missing=wanted.filter(n=>!items.some(t=>t.name===n))
 return <main className="audeAlerts">
 <header><h1>알림 관리</h1><a href="/admin/alerts">다시 조회</a></header>
 <p>아우데심리상담센터 · 카카오 알림톡</p>
 {error&&<p role="alert">{error}</p>}
 {!!items.length&&<section>{['APPROVED','INSPECTING','PENDING','REJECTED'].map(s=><div key={s}>{labels[s]} <strong>{items.filter(t=>t.status===s).length}</strong></div>)}</section>}
 {items.map(t=><details key={t.templateId}>
 <summary><span>{t.name}</span><b data-status={t.status}>{labels[t.status]||t.status||'미확인'}</b></summary>
 <article><small>{t.templateId}</small><p>{t.content}</p>{t.extra&&<p>{t.extra}</p>}
 <div>변수 · {[...new Set([...(t.variables||[]).map(v=>v.name),...((t.content||'').match(/#\{[^}]+\}/g)||[]).map(v=>v.slice(2,-1))])].join(', ')||'없음'}</div>
 {t.buttons?.length?t.buttons.map((b,i)=><aside key={i}><strong>{b.buttonName}</strong> · {b.buttonType==='WL'?(b.targetOut===true?'외부 브라우저':b.targetOut===false?'카카오톡 내부':'브라우저 설정 미확인'):b.buttonType}
 {b.buttonType==='WL'&&<><div>모바일 · {b.linkMo||'미설정'}</div><div>PC · {b.linkPc||'미설정'}</div></>}</aside>):<div>버튼 없음</div>}
 {t.comments?.map((c,i)=><p key={i}>검수 의견 · {c.content}</p>)}
 <div>문자 대체발송 · {t.templateId==='KA01TP221027002252645FPwAcO9SguY'?'가입 인증 요청에서 비활성화':'솔라피 콘솔 및 발송 설정 확인 필요'}</div>
 </article></details>)}
 {!!missing.length&&<footer><strong>{error?'조회되지 않은 항목':'목록에서 이름이 일치하지 않는 항목'}</strong><p>{missing.join(' · ')}</p></footer>}
 <a href="https://console.solapi.com/" target="_blank" rel="noopener noreferrer">솔라피 콘솔 열기 ↗</a>
 </main>
}
