'use client'
import {useLayoutEffect,useRef,useState} from 'react'
import {Search,X} from 'lucide-react'

const memory=new Map<string,{query:string;scroll:number}>()
export function forgetPeople(){memory.clear()}
const keys='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
const compact=(s:string)=>s.normalize('NFC').replace(/[\s()+.-]/g,'').toLowerCase()
function range(value:string,query:string){
 const q=compact(query)
 if(!q)return
 const indexes:number[]=[]
 let target=''
 const initial=/^[ㄱ-ㅎ]+$/.test(q)
 for(let i=0;i<value.length;i++){
  let ch=compact(value[i])
  if(!ch)continue
  if(initial&&/[가-힣]/.test(ch))ch=keys[Math.floor((ch.charCodeAt(0)-44032)/588)]
  indexes.push(i);target+=ch
 }
 let start=target.indexOf(q)
 if(start<0&&!initial&&/[ㄱ-ㅎ]$/.test(q)){
  const base=q.slice(0,-1)
  for(let i=0;i+q.length<=target.length;i++){
   if(target.startsWith(base,i)&&keys[Math.floor((target.charCodeAt(i+base.length)-44032)/588)]===q.at(-1)){start=i;break}
  }
 }
 if(start>=0)return [indexes[start],indexes[start+q.length-1]+1]
}
export function matches(q:string,...fields:(string|null|undefined)[]){
 const normalized=compact(q)
 if(!normalized)return true
 if(!/[ㄱ-ㅎ]$/.test(normalized))return fields.some(v=>v&&compact(v).includes(normalized))
 return fields.some(v=>v&&range(v,normalized))
}
export function hit(v:string,q:string){
 const pair=range(v,q)
 return pair?<>{v.slice(0,pair[0])}<mark>{v.slice(pair[0],pair[1])}</mark>{v.slice(pair[1])}</>:v
}
export function displayPhone(v?:string|null){
 const digits=v?.replace(/\D/g,'')||''
 return /^0\d{8,10}$/.test(digits)?[digits.slice(0,3),digits.slice(3,-4),digits.slice(-4)].join('-'):''
}
export function usePeople(key:string,ready=true){
 const [query,set]=useState('')
 const box=useRef<HTMLDivElement>(null)
 const before=useRef(new Map<HTMLElement,number>())
 const restore=useRef(true)
 useLayoutEffect(()=>{
  if(!ready||!key)return
  const saved=memory.get(key)
  if(saved&&restore.current){set(saved.query);requestAnimationFrame(()=>{if(box.current)box.current.scrollTop=saved.scroll})}
  restore.current=false
  const remember=()=>{memory.set(key,{query:memory.get(key)?.query||'',scroll:box.current?.scrollTop||0})}
  const scroller=box.current
  scroller?.addEventListener('scroll',remember,{passive:true})
  return ()=>scroller?.removeEventListener('scroll',remember)
 },[key,ready])
 useLayoutEffect(()=>{
  const old=before.current
  if(!box.current||matchMedia("(prefers-reduced-motion: reduce)").matches)return
  for(const row of Array.from(box.current.children) as HTMLElement[]){
   if(row.getBoundingClientRect().top>innerHeight+100)break
   const top=old.get(row)
   const dy=top===undefined?6:top-row.getBoundingClientRect().top
   if(dy)row.animate([{transform:'translateY('+Math.min(50,Math.max(-50,dy))+'px)',opacity:top===undefined?0:.7},{transform:'none',opacity:1}],{duration:165,easing:'ease-out'})
  }
  old.clear()
 },[query])
 function change(v:string){
  if(v===query)return
  memory.set(key,{query:v,scroll:box.current?.scrollTop||0})
  if(box.current&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   for(const el of Array.from(box.current.children) as HTMLElement[]){
    const r=el.getBoundingClientRect()
    if(r.top>innerHeight+100)break
    if(r.bottom>=0)before.current.set(el,r.top)
   }
  }
  if(box.current)box.current.scrollTop=0
  set(v)
 }
 return {query,change,box}
}
export function PeopleSearch({query,change}:{query:string;change:(s:string)=>void}){
 const ref=useRef<HTMLInputElement>(null)
 return <div className="peopleSearch" role="search"><Search size={18}/><input ref={ref} autoComplete="off" spellCheck={false} aria-label="이름, 전화번호, 사례번호 검색" placeholder="이름, 전화번호, 사례번호 검색" value={query} onChange={e=>change(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')change('')}}/>
 {query&&<button type="button" aria-label="검색어 지우기" onClick={()=>{change('');ref.current?.focus()}}><X size={16}/></button>}</div>
}
