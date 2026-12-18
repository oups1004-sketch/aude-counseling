'use client'
import {useFormStatus} from 'react-dom'
export default function AuthButton({disabled,action}:{disabled:boolean;action:'login'|'signup'|'reset'}){
 const {pending}=useFormStatus()
 return <><input type="hidden" name="action" value={action}/>
 <button type="submit" disabled={disabled||pending} aria-busy={pending} aria-live="polite">
 {pending&&<svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" style={{verticalAlign:'middle',marginRight:8}}><circle cx="10" cy="10" r="8" stroke="currentColor" fill="none" strokeWidth="2" strokeDasharray="34 16"><animateTransform attributeName="transform" type="rotate" from="0 10 10" to="360 10 10" dur="0.9s" repeatCount="indefinite"/></circle></svg>}
 {pending?(action==='login'?'로그인 중…':'저장 중…'):action==='signup'?'가입하기':action==='reset'?'비밀번호 변경':'로그인'}
 </button></>
}
