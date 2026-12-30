"use client";
import {Preview} from './Preview'
import {useState} from 'react'
import {Search,X} from 'lucide-react'
import {alerts,alertList,ordered} from '../../lib/alert-ids'
import {usable,fields} from './fields'
import type {Template} from './templates'
const labels:Record<string,string>={APPROVED:'승인',INSPECTING:'검수 중',PENDING:'검수 대기',REJECTED:'반려'}
export default function AlertTemplates({items,choose}:{items:Template[],choose:(id:string)=>void}){
 const [query,setQuery]=useState('')
 const q=query.trim().toLowerCase()
 const checks=alertList.map(({name,id})=>{
   const t=items.find(item=>item.templateId===id)
   const state=!t?'조회 안 됨':t.status!=='APPROVED'?(labels[t.status]||t.status||'상태 미확인'):
     id===alerts.otp.id?'인증 전용':id===alerts.consent.id?'동의서 요청 전용':t.name.trim()!==name?'이름 확인':usable(t)?'수동 발송 가능':'내용·링크 확인'
   return [name,state,t?'변수 '+(fields(t).join(', ')||'없음'):''].filter(Boolean).join(' · ')
 })
 const matches=ordered(items).filter(t=>!q||[t.name,t.content,t.extra,t.templateId,labels[t.status],...(t.variables||[]).map(v=>v.name),...(t.buttons||[]).map(b=>b.buttonName)].some(value=>typeof value==="string"&&value.toLowerCase().includes(q)))
 return <>
 {items.length>0&&<div className="alertSearchBar">
  <div className="alertSearch"><Search size={18}/><input type="search" aria-label="알림톡 템플릿 검색" placeholder="템플릿명, 내용 또는 변수 검색" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" aria-label="검색어 지우기" onClick={()=>setQuery('')}><X size={16}/></button>}</div>
  <span aria-live="polite">{matches.length}개{q?' 검색 결과':''}</span>
 </div>}
 {q&&!matches.length&&<div className="alertEmpty">검색 결과가 없습니다.</div>}
 {matches.map(t=><details name="templates" key={t.templateId}>
 <summary><span>{t.name}</span><b data-status={t.status}>{labels[t.status]||t.status||'미확인'}</b></summary>
 <article><Preview t={t} fallback/>
 <div className="sampleActions">{t.templateId===alerts.consent.id&&<small>내담자 동의서 요청에서 발송 · 이름과 서류 링크 자동 입력</small>}{usable(t)&&<button className="sendBlue" onClick={()=>choose(t.templateId)}>이 템플릿으로 발송</button>}</div>
 <details><summary>상세 정보</summary><small>{t.templateId}</small>
 <div>변수 · {fields(t).join(', ')||'없음'}</div>
 {t.buttons?.length?t.buttons.map((b,i)=><aside key={i}><strong>{b.buttonName}</strong> · {b.buttonType==='WL'?(b.targetOut===true?'외부 브라우저':b.targetOut===false?'카카오톡 내부':'브라우저 설정 미확인'):b.buttonType}
 {b.buttonType==='WL'&&<><div>모바일 · {b.linkMo||'미설정'}</div><div>PC · {b.linkPc||'미설정'}</div></>}</aside>):<div>버튼 없음</div>}
 {t.comments?.map((c,i)=><p key={i}>검수 의견 · {c.content}</p>)}
 <div>문자 대체발송 · {t.templateId===alerts.otp.id?'가입 인증 요청에서 비활성화':t.templateId===alerts.consent.id?'동의서 요청 시 문자 대체 발송':'솔라피 콘솔 및 발송 설정 확인 필요'}</div>
 </details></article></details>)}
 <details>
 <summary><span>등록 ID 대조</span><b>승인 확인 {alertList.filter(a=>items.some(t=>t.templateId===a.id&&t.status==='APPROVED')).length} / {alertList.length}</b></summary>
 <article><small>현재 조회된 목록 기준입니다. 자동 발송은 별도 설정이 필요합니다.</small>
 <textarea aria-label="템플릿별 상태 및 변수 복사용" readOnly rows={10} style={{width:'100%',fontSize:14,lineHeight:1.8}} value={checks.join('\n')} onFocus={e=>e.currentTarget.select()}/>
 </article></details>

 </>
}
