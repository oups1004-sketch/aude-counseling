'use client'
import {useEffect,useState,useRef} from 'react'
import {officeFetch} from './officeData'
import type {AssessmentEntry} from '../lib/assessment-hub-model'
import {ageOn,schedule} from './reportInfo'
import {seoulDate} from '../lib/operations-model'
import {pdfFile,renderPages} from './reportPdf'
type Draft=Record<string,string>
export default function ReportEditor({client,name,items,onDirty}:{client:string;name:string;items:AssessmentEntry[];onDirty:(value:boolean)=>void}){
 const key=items[0].orderId||items[0].id
 const url='/api/admin/report?client='+client+'&key='+key
 const [draft,set]=useState<Draft>({}),[ready,init]=useState(false),[person,identify]=useState({name:'',birth:'',gender:''}),[error,fail]=useState(''),[saving,busy]=useState(false),[pages,preview]=useState<string[]>([])
 const version=useRef(0),[saved,mark]=useState<Draft>(draft),[running,run]=useState(false)
 const [wide,widen]=useState(false)
 const {date,label,value}=schedule(items)
 const fullname=person.name||name
 const sex=person.gender||draft.reportGender||''
 const age=ageOn(person.birth,date||seoulDate())
 const tests=items.map(t=>t.testName).join(' · ')
 useEffect(()=>preview([]),[date,tests,fullname,sex,age])
 const dirty=draft!==saved
 useEffect(()=>{let live=true;officeFetch(url,{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{
  if(!live)return
  const old:Draft=d.contents||{}
  const guided=[old.purpose,...items.map(t=>old[t.id]),old.overview,old.advice].filter(Boolean).join('\n\n')
  const content:Draft=old.combined!==undefined?{...old}:{...old,combined:old.mode==='free'?old.free||'':guided,alternate:old.mode==='free'?guided:old.free||''}
  if(!old.plainTextVersion&&typeof content.combined==="string"){
   const plain=content.combined.replace(/\*\*([^\n]+?)\*\*/g,'$1').replace(/__([^\n]+?)__/g,'$1')
   if(plain!==content.combined){content.originalFormatted=content.combined;content.combined=plain}
   content.plainTextVersion='1'
  }
  version.current=d.version||0;set(content);mark(content);identify({name:d.name,birth:d.birth,gender:d.gender});init(true)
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
 const fields=[['combined','종합해석']]
 const sections=fields.map(([k,title])=>[title,draft[k]||'']).filter(([,v])=>v.trim())
 async function build(){
  run(true);fail('')
  try{
   const [r,details]=await Promise.all([fetch(url+'&seal=1',{cache:'no-store'}),fetch('/api/admin/assessment-hub?detail=1&clientId='+client,{cache:'no-store'})])
   if(!r.ok||!details.ok)throw Error()
   const profile=await r.json()
   const fresh:AssessmentEntry[]=(await details.json()).entries.filter((t:AssessmentEntry)=>!t.deletedAt&&(t.orderId||t.id)===key)
   if(!fresh.length||schedule(fresh).date!==date||fresh.map(t=>t.testName).join(' · ')!==tests){
    fail('검사 정보나 일정이 변경됐어요. 보고서를 다시 열어 주세요.');return
   }
   if(profile.birth!==person.birth||profile.gender!==person.gender||profile.name!==person.name){
    identify({name:profile.name,birth:profile.birth,gender:profile.gender});fail('기본정보가 변경됐어요. 확인 후 다시 미리보기를 눌러 주세요.');return
   }
   preview(await renderPages(fullname,tests,date,sections,profile.seal,sex||'미입력',date?age:''))
  }catch{fail('미리보기 생성 실패 · 다시 시도해 주세요.')}finally{run(false)}
 }
 function download(){
  const a=document.createElement('a'),href=URL.createObjectURL(pdfFile(pages))
  a.href=href;a.download=fullname+'_아우데_심리검사_해석보고서.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),30000)
 }
 if(!ready)return <p>{error||'초안 불러오는 중…'}</p>
 return <div className="reportWork" data-wide={wide}>
 <div className="reportBar"><strong>심리검사 해석보고서</strong><small role="status">{saving?'저장 중…':dirty?'저장 대기':version.current?'임시저장 완료':'새 초안'}</small></div>
 <dl className="reportIdentity">{[['성명',fullname],['성별',sex],['연령',age+(age&&!date?' (현재)':'')],['검사실시자','이성민'],[date?'해석상담일':label,value],['검사 구성',tests]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v||'미입력'}</dd></div>)}</dl>
 {(!sex||!age)&&<small>누락된 성별이나 생년월일은 내담자 기본정보에서 확인해 주세요.</small>}
 {!date&&<small>실제 해석일이 확정되기 전에는 보고서에 해석일과 연령을 표시하지 않습니다.</small>}
 {error&&<p role="alert">{error}</p>}
 {pages.length?<div className="reportPages">{pages.map((src,i)=><img key={i} src={src} alt={'해석보고서 '+(i+1)+'쪽'}/>)}</div>:<>
 {draft.originalFormatted&&<details><summary>이전 서식 원문 · 발급 제외</summary><p style={{whiteSpace:'pre-wrap'}}>{draft.originalFormatted}</p></details>}
 {draft.alternate&&<details><summary>이전 작성 방식의 초안 · 발급 제외</summary><p style={{whiteSpace:'pre-wrap'}}>{draft.alternate}</p></details>}
 {fields.map(([id,title])=><div key={id} className="reportField"><strong>{title}</strong>
 <small>{(draft[id]||'').length.toLocaleString('ko-KR')}자</small>
 <button type="button" aria-pressed={wide} onClick={()=>widen(v=>!v)}>{wide?'원래 크기':'넓게 쓰기'}</button>
 <textarea aria-label={title} rows={16} maxLength={Math.max(32000,draft[id]?.length||0)} value={draft[id]||''} disabled={running} onChange={e=>change(id,e.target.value)} placeholder="내담자에게 전달할 내용을 작성하세요."/></div>)}
 </>}
 <div className="reportBar reportEnd">{pages.length?<><button onClick={()=>preview([])}>수정</button><button onClick={download}>PDF 다운로드</button></>:<><button disabled={saving||!dirty} onClick={save}>임시저장</button><button disabled={dirty||saving||running||!sections.length} onClick={build}>{running?'생성 중…':'보고서 미리보기'}</button></>}</div>
 </div>
}
