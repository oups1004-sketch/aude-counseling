"use client";
import {useState} from 'react'
import {Search,X} from 'lucide-react'
import {usable} from './fields'
import type {Template} from './templates'
const labels:Record<string,string>={APPROVED:'승인',INSPECTING:'검수 중',PENDING:'검수 대기',REJECTED:'반려'}
export default function AlertTemplates({items,choose}:{items:Template[],choose:(id:string)=>void}){
 const [query,setQuery]=useState('')
 const q=query.trim().toLowerCase()
 const matches=items.filter(t=>!q||[t.name,t.content,t.extra,t.templateId,labels[t.status],...(t.variables||[]).map(v=>v.name),...(t.buttons||[]).map(b=>b.buttonName)].some(value=>typeof value==="string"&&value.toLowerCase().includes(q)))
 return <>
 {items.length>0&&<div className="alertSearchBar">
  <div className="alertSearch"><Search size={18}/><input type="search" aria-label="알림톡 템플릿 검색" placeholder="템플릿명, 내용 또는 변수 검색" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" aria-label="검색어 지우기" onClick={()=>setQuery('')}><X size={16}/></button>}</div>
  <span aria-live="polite">{matches.length}개{q?' 검색 결과':''}</span>
 </div>}
 {q&&!matches.length&&<div className="alertEmpty">검색 결과가 없습니다.</div>}
 {matches.map(t=><details name="templates" key={t.templateId}>
 <summary><span>{t.name}</span><b data-status={t.status}>{labels[t.status]||t.status||'미확인'}</b></summary>
 <article>{usable(t)&&<button className="sendBlue" onClick={()=>choose(t.templateId)}>이 템플릿으로 발송</button>} <small>{t.templateId}</small><p>{t.content}</p>{t.extra&&<p>{t.extra}</p>}
 <div>변수 · {Array.from(new Set([...(t.variables||[]).map(v=>v.name),...((t.content||'').match(/#\{[^}]+\}/g)||[]).map(v=>v.slice(2,-1))])).join(', ')||'없음'}</div>
 {t.buttons?.length?t.buttons.map((b,i)=><aside key={i}><strong>{b.buttonName}</strong> · {b.buttonType==='WL'?(b.targetOut===true?'외부 브라우저':b.targetOut===false?'카카오톡 내부':'브라우저 설정 미확인'):b.buttonType}
 {b.buttonType==='WL'&&<><div>모바일 · {b.linkMo||'미설정'}</div><div>PC · {b.linkPc||'미설정'}</div></>}</aside>):<div>버튼 없음</div>}
 {t.comments?.map((c,i)=><p key={i}>검수 의견 · {c.content}</p>)}
 <div>문자 대체발송 · {t.templateId==='KA01TP221027002252645FPwAcO9SguY'?'가입 인증 요청에서 비활성화':'솔라피 콘솔 및 발송 설정 확인 필요'}</div>
 </article></details>)}
 </>
}
