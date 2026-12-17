'use client'
import {useState} from 'react'
import {areas} from './regions'
export default function Region(){
 const [p,set]=useState('')
 return <fieldset className="residence"><legend>거주지역 (선택)</legend><div className="regionPair">
 <select aria-label="시·도" name="province" value={p} onChange={e=>set(e.target.value)}><option value="">시·도</option>{Object.keys(areas).map(a=><option key={a}>{a}</option>)}</select>
 {areas[p]&&<select key={p} name="city" aria-label="시·군·구"><option value="">시·군·구</option>{areas[p].split(' ').map(c=><option key={c}>{c}</option>)}</select>}</div>
 {p&&<label className="ageCheck"><input name="regionConsent" type="checkbox"/><span>거주지역 수집·이용에 동의합니다 (선택)<small>지역별 상담 안내용 · 탈퇴 시까지 보관<br/>동의하지 않아도 가입할 수 있으며 지역은 저장되지 않습니다.</small></span></label>}</fieldset>
}
