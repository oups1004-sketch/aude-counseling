'use client'
import {useEffect,useState,useRef} from 'react'
import {officeFetch} from './officeData'
import type {AssessmentEntry} from '../lib/assessment-hub-model'
import {pdfFile,renderPages} from './reportPdf'
type Draft=Record<string,string>
export default function ReportEditor({client,name,items,onDirty}:{client:string;name:string;items:AssessmentEntry[];onDirty:(value:boolean)=>void}){
 const key=items[0].orderId||items[0].id
 const url='/api/admin/report?client='+client+'&key='+key
 const [draft,set]=useState<Draft>({}),[ready,init]=useState(false),[purpose,suggest]=useState(''),[error,fail]=useState(''),[saving,busy]=useState(false),[pages,preview]=useState<string[]>([])
 const version=useRef(0),[saved,mark]=useState<Draft>(draft),[running,run]=useState(false)
 const dirty=draft!==saved
 useEffect(()=>{let live=true;officeFetch(url,{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{
  if(!live)return
  const content=d.contents||{};version.current=d.version||0;set(content);mark(content);suggest(d.purpose||'');init(true)
 }).catch(()=>{if(live)fail('초안을 열지 못했습니다. 다시 열어 주세요.')});return()=>{live=false}},[url])
 useEffect(()=>{onDirty(dirty||saving||running)},[dirty,saving,running,onDirty])
 async function save(){
  if(saving||!dirty)return
  busy(true);fail('')
  try{
   const r=await fetch('/api/admin/report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({client,key,contents:draft,version:version.current})})
   if(!r.ok)throw Error()
   version.current=(await r.json()).version;mark(draft)
  }catch{fail('저장 실패 · 내용을 복사해 보관하고 다른 창의 변경 여부를 확인해 주세요.')}finally{busy(false)}
 }
 useEffect(()=>{if(!dirty||saving||error)return;const timer=setTimeout(save,1200);return()=>clearTimeout(timer)},[dirty,draft,saving,error])
 function change(id:string,v:string){set(old=>({...old,[id]:v}));preview([]);fail('')}
 const free=draft.mode==='free'
 const fields=free?[['free','심리검사 해석']]:[['purpose','검사 목적'],...items.map(t=>[t.id,t.testName]),['overview','종합 해석'],['advice','제언']]
 const sections=fields.map(([k,title])=>[title,draft[k]||'']).filter(([,v])=>v.trim())
 async function build(){
  run(true);fail('')
  try{
   const r=await officeFetch(url+'&seal=1',{cache:'no-store'})
   if(!r.ok)throw Error()
   preview(await renderPages(name,items.map(t=>t.testName).join(' · '),items[0].interpretationDate,sections,(await r.json()).seal))
  }catch{fail('미리보기 생성 실패 · 다시 시도해 주세요.')}finally{run(false)}
 }
 function download(){
  const a=document.createElement('a'),href=URL.createObjectURL(pdfFile(pages))
  a.href=href;a.download=name+'_아우데_심리검사_해석보고서.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),30000)
 }
 if(!ready)return <p>{error||'초안 불러오는 중…'}</p>
 return <div className="reportWork">
 <div className="reportBar"><strong>{name} · 해석보고서</strong><small role="status">{saving?'저장 중…':dirty?'저장 대기':version.current?'임시저장 완료':'새 초안'}</small></div>
 <small>{items.map(t=>t.testName).join(" · ")}</small>
 {error&&<p role="alert">{error}</p>}
 {pages.length?<div className="reportPages">{pages.map((src,i)=><img key={i} src={src} alt={'해석보고서 '+(i+1)+'쪽'}/>)}</div>:<>
 <div className="reportBar"><button onClick={()=>change('mode',free?'guided':'free')}>{free?'항목별 작성':'자유 작성'}</button><small>현재 방식으로 작성한 내용만 발급</small></div>
 {fields.map(([id,title])=><div key={id} className="reportField"><strong>{title}</strong>
 {id==='purpose'&&purpose&&!draft.purpose&&<button onClick={()=>change(id,purpose)}>신청 내용 불러오기</button>}
 {['굵게','밑줄','목록'].map((label,i)=><button key={label} onClick={e=>{
 const t=e.currentTarget.parentElement!.querySelector('textarea')!,a=t.selectionStart,b=t.selectionEnd,token=['**','__','• '][i]
 const value=i===2?token+t.value.slice(a,b).replaceAll('\n','\n• '):token+t.value.slice(a,b)+token
 change(id,t.value.slice(0,a)+value+t.value.slice(b));requestAnimationFrame(()=>{t.focus();t.setSelectionRange(a+token.length,a+value.length-(i===2?0:token.length))})
 }}>{label}</button>)}
 <textarea aria-label={title} rows={free?15:4} maxLength={32000} value={draft[id]||''} disabled={running} onChange={e=>change(id,e.target.value)} placeholder="내담자에게 전달할 내용을 작성하세요."/></div>)}
 </>}
 <div className="reportBar reportEnd">{pages.length?<><button onClick={()=>preview([])}>수정</button><button onClick={download}>PDF 다운로드</button></>:<><button disabled={saving||!dirty} onClick={save}>임시저장</button><button disabled={dirty||saving||running||!sections.length} onClick={build}>{running?'생성 중…':'보고서 미리보기'}</button></>}</div>
 </div>
}
