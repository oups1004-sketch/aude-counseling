'use client'
import {useState,useRef} from 'react'
import {ChevronDown,MessageSquareText} from 'lucide-react'
export default function QuickText({name,phone,expandable=false}:{name:string;phone?:string|null;expandable?:boolean}){
 const [open,setOpen]=useState(false)
 const to=(phone||'').replace(/[ -]/g,'')
 const valid=/^010\d{8}$/.test(to)
 const [draft,set]=useState(''),[busy,wait]=useState(false),[note,notice]=useState('')
 const lock=useRef(false)
 async function send(){
  if(!valid||!draft.trim()||lock.current)return
  lock.current=true;wait(true);notice('')
  try{
   const response=await fetch('/api/admin/dispatch',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:'sms',to,text:draft.trim()})})
   const result=await response.json()
   if(result.accepted){set('');notice('발송 요청을 접수했습니다.')}
   else notice(result.error||'발송 내역을 확인해 주세요.')
  }catch{notice('처리 여부를 확인하지 못했습니다. 재전송 전 발송 내역을 확인해 주세요.')}
  finally{lock.current=false;wait(false)}
 }
 const content=valid?<div style={{display:'grid',gap:10,marginTop:14}}>
 <strong>{name} · {to.replace(/(\d{3})(\d{4})(\d{4})/,'$1-$2-$3')}</strong>
 <textarea aria-label="문자 내용" rows={5} maxLength={1000} disabled={busy} value={draft} placeholder="문자 내용을 입력하세요" onChange={e=>{set(e.target.value);notice('')}} style={{width:'100%',boxSizing:'border-box',borderRadius:10,padding:12,border:'1px solid #d6dfec',font:'inherit'}}/>
 <small>발신 070-4507-1330</small>
 <button type="button" disabled={busy||!draft.trim()} onClick={send} style={{border:0,borderRadius:10,padding:12,color:'white',background:'#315b92',opacity:busy||!draft.trim().length?0.55:1}}>{busy?'전송 중…':'문자 발송'}</button>
 <span role="status">{note}</span></div>:<p>등록된 휴대전화 번호를 확인해 주세요.</p>
 if(expandable)return <div className="caseText">
  <button className="caseTextToggle" type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>
   <MessageSquareText size={17} aria-hidden="true"/>문자 보내기<ChevronDown size={16} aria-hidden="true"/>
  </button>
  <div className="caseFold" data-open={open} inert={!open}><div><div className="caseTextBody">{content}</div></div></div>
 </div>
 return <details style={{margin:'16px 0',padding:14,border:'1px solid #dbe3ef',borderRadius:14,background:'#f7faff'}}>
 <summary style={{cursor:'pointer',color:'#305787',fontWeight:600,fontSize:14}}><MessageSquareText size={16} style={{verticalAlign:'middle'}}/> 문자 보내기</summary>
 {content}</details>
}
