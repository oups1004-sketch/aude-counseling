'use client'
import {useState} from 'react'
import {areas} from './regions'
export default function Region({initial='',field,required=false}:{required?:boolean;initial?:string|null;field?:string}){
 const [province='',district='']=(initial??'').split(' ')
 const [p,set]=useState(province),[city,choose]=useState(district)
 return <fieldset className="residence">
 {!field&&<legend>거주지역 ({required?'필수':'선택'})</legend>}
 <div className="regionPair">
 <select required={required} aria-label="시·도" name="province" value={p} onChange={e=>{set(e.target.value);choose('')}}><option value="">시·도</option>{Object.keys(areas).map(a=><option key={a}>{a}</option>)}</select>
 {areas[p]&&<select required={required} aria-label="시·군·구" name="city" value={city} onChange={e=>choose(e.target.value)}><option value="">시·군·구</option>{areas[p].split(' ').map(c=><option key={c}>{c}</option>)}</select>}
 </div>
 {field&&<input type="hidden" name={field} value={[p,city].filter(Boolean).join(' ')}/>}
 </fieldset>
}

