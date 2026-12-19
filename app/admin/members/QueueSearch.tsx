'use client'
import {useEffect,useRef,useState} from 'react'
import {useRouter} from 'next/navigation'
import {Search,X} from 'lucide-react'

export default function QueueSearch({term,tab}:{term:string;tab:string}){
 const router=useRouter()
 const input=useRef<HTMLInputElement>(null)
 const [value,set]=useState(term)
 const [composing,compose]=useState(false)
 const clean=value.replace(/[^가-힣ㄱ-ㅎa-zA-Z0-9 -]/g,'').trim().slice(0,50)
 useEffect(()=>{
  if(composing||clean===term)return
  const id=setTimeout(()=>router.replace('/admin/applications?tab='+tab+(clean?'&q='+encodeURIComponent(clean):''),{scroll:false}),clean?300:0)
  return()=>clearTimeout(id)
 },[clean,term,tab,composing,router])
 return <div className="peopleSearch" role="search"><Search size={18} aria-hidden="true"/>
 <input ref={input} aria-label="이름, 사례번호 검색" placeholder="이름, 사례번호 검색" autoComplete="off" maxLength={50} value={value} onChange={e=>set(e.target.value)} onCompositionStart={()=>compose(true)} onCompositionEnd={()=>compose(false)} onKeyDown={e=>{if(e.key==='Escape'&&!composing)set('')}}/>
 {value&&<button type="button" aria-label="검색어 지우기" onClick={()=>{set('');input.current?.focus()}}><X size={16}/></button>}</div>
}
