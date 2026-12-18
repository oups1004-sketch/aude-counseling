'use client'
import {useRef,useState} from 'react'
import {closeness} from './model'

export default function Family({name,required}:{name:string;required?:boolean}){
 const [rows,setRows]=useState<number[]>([])
 const [skip,defer]=useState(false)
 const next=useRef(0)
 return <div className="familyEditor">
  <p>예시　아버지 · 가까움</p>
  {rows.map((id,index)=><fieldset key={id}>
   <legend>가족 구성원 {index+1}</legend>
   <div className="familyLine">
    <input name={name+'.relation'} aria-label={`가족 ${index+1} 관계`} required pattern=".*\S.*" maxLength={24} placeholder="관계 입력 (예: 아버지)" autoComplete="off"/>
    <button type="button" aria-label={`구성원 ${index+1} 삭제`} onClick={()=>setRows(old=>old.filter(x=>x!==id))}>삭제</button>
   </div>
   <div className="auRow" role="radiogroup" aria-label={`가족 ${index+1} 친밀도`}>
    {closeness.map(level=><label key={level}><input type="radio" name={name+'.level.'+id} required value={level}/>{level}</label>)}
   </div>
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
