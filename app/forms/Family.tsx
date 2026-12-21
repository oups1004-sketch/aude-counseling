'use client'
import {useRef,useState} from 'react'
import {closeness} from './model'

export default function Family({name,required}:{name:string;required?:boolean}){
 const [rows,setRows]=useState<number[]>([])
 const [skip,defer]=useState(false)
 const next=useRef(0)
 return <div className="familyEditor">
  <p>예시　아버지 · 4점 (가까움)</p>
  {rows.map((id,index)=><fieldset key={id}>
   <legend>가족 구성원 {index+1}</legend>
   <div className="familyLine">
    <input name={name+'.relation'} aria-label={`가족 ${index+1} 관계`} required pattern=".*\S.*" maxLength={24} placeholder="관계 입력 (예: 아버지)" autoComplete="off"/>
    <button type="button" aria-label={`구성원 ${index+1} 삭제`} onClick={()=>setRows(old=>old.filter(x=>x!==id))}>삭제</button>
   </div>
   <ScoreScale name={name+'.level.'+id} family label={`가족 ${index+1} 친밀도`} required/>
   <input type="hidden" name={name+'.index'} value={id}/>
  </fieldset>)}
  <button type="button" className="familyAdd" onClick={e=>{
   const id=next.current++,box=e.currentTarget.parentElement
   defer(false);setRows(old=>[...old,id])
   requestAnimationFrame(()=>box?.querySelector<HTMLInputElement>('fieldset:last-of-type input')?.focus())
  }}>＋ 가족 구성원 추가</button>
  {!rows.length&&<div className="auRow"><label><input type="checkbox" name={name+'.skip'} value="yes" checked={skip} required={required} onChange={e=>defer(e.target.checked)}/>답변하지 않을래요</label></div>}
 </div>
}

export function ScoreScale({name,label,family=false,required}:{name:string;label:string;family?:boolean;required?:boolean}){
 const choices=family?closeness:Array.from({length:11},(_,i)=>String(i))
 return <div className="auScore" role="radiogroup" aria-label={label}>
  <div className={family?'scoreOptions':'scoreOptions eleven'}>
   {choices.map((value,i)=>{
    const n=family?i+1:i
    return <label key={value}>
     <input type="radio" name={name} required={required} value={value} aria-label={n+'점'+(family?' '+value:'')}/>
     <span>{n}</span>
    </label>
   })}
  </div>
  <div className="scoreEnds"><span>{family?'매우 멂':'0 · 전혀 힘들지 않음'}</span><span>{family?'매우 가까움':'10 · 매우 힘듦'}</span></div>
 </div>
}
