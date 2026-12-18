'use client'
import {useFormStatus} from 'react-dom'
export default function AuthButton({disabled,action}:{disabled:boolean;action:'login'|'signup'|'reset'}){
 const {pending}=useFormStatus()
 return <><input type="hidden" name="action" value={action}/>
 <button type="submit" disabled={disabled||pending} aria-busy={pending} aria-live="polite">
 {pending?(action==='login'?'로그인 중…':'저장 중…'):action==='signup'?'가입하기':action==='reset'?'비밀번호 변경':'로그인'}
 </button></>
}
