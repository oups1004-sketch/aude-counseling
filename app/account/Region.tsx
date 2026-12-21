'use client'
import {useId,useRef,useState,useEffect} from 'react'
import {areas} from './regions'
import './region-search.css'

const options=Object.entries(areas).flatMap(([province,names])=>
 names.split(' ').map(city=>[province,city].filter(Boolean).join(' ')))
const clean=(s:string)=>s.replace(/\s/g,'')
export default function Region({initial='',field,required=false}:{required?:boolean;initial?:string|null;field?:string}){
 const id=useId(),ref=useRef<HTMLInputElement>(null)
 const [query,set]=useState(initial||''),[open,show]=useState(false),[active,focus]=useState(-1)
 const selected=options.find(o=>clean(o)===clean(query))||''
 const [province='',city='']=selected.split(' ')
 const results=options.filter(o=>clean(o).includes(clean(query)))
 useEffect(()=>{
   ref.current?.setCustomValidity(query&&!selected?'목록에서 거주지역을 선택해 주세요.':'')
 },[query,selected])
 useEffect(()=>{if(active>=0)document.getElementById(id+'-'+active)?.scrollIntoView({block:'nearest'})},[active,id])
 function pick(label:string){set(label);show(false);focus(-1);ref.current?.blur()}
 return <div className="audeLocation">
 {!field&&<label htmlFor={id}>거주지역</label>}
 <div className="locationEntry">
 <input id={id} ref={ref} role="combobox" aria-label="거주지역" autoComplete="off" required={required}
 aria-expanded={open} aria-controls={id+'-list'} aria-autocomplete="list"
 aria-activedescendant={open&&active>=0?id+'-'+active:undefined}
 placeholder="시·도 또는 시·군·구 검색" value={query}
 onFocus={e=>{show(true);focus(-1);if(selected)e.target.select()}}
 onBlur={()=>show(false)} onClick={()=>show(true)}
 onChange={e=>{set(e.target.value);focus(-1);show(true)}}
 onKeyDown={e=>{
   if(e.nativeEvent.isComposing)return
   if(e.key==='Escape'){show(false);return}
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){
     e.preventDefault();show(true)
     if(results.length)focus(e.key==='ArrowDown'?Math.min(active+1,results.length-1):Math.max(0,active-1))
   }
   if(open&&e.key==='Enter'){e.preventDefault();if(results.length)pick(results[Math.max(0,active)])}
 }}/>
 {open&&<div id={id+'-list'} role="listbox" aria-label="지역 검색 결과" className="locationList">
 {results.map((name,i)=><div role="option" aria-selected={active===i||active<0&&selected===name} id={id+'-'+i}
 key={name} onMouseDown={e=>e.preventDefault()} onClick={()=>pick(name)}>{name}</div>)}
 {!results.length&&<div role="status">시·군·구 이름으로 다시 검색해 주세요.</div>}
 </div>}
 </div>
 <input type="hidden" name="province" value={province}/><input type="hidden" name="city" value={city}/>
 {field&&<input type="hidden" name={field} value={selected}/>}
 </div>
}
