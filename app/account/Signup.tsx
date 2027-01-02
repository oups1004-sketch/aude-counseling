'use client'
import {useRef,useState,useEffect,type ReactNode} from 'react'
import {ChevronLeft} from 'lucide-react'
import {submitAccount} from './actions'
import {Password} from './RoomControls'
import Region from './Region'
import PhoneField from './PhoneField'
import AuthButton from './AuthButton'
import {contactValue,type Channel} from './contact'

export default function Signup({preview,channels,intent,returnView,returnDocument,needsCode,children}:{preview:boolean;channels:Record<Channel,boolean>;intent:string;returnView:string;returnDocument:string;needsCode:boolean;children:ReactNode}){
 const [step,go]=useState(0),[reverse,back]=useState(false)
 const [verified,setVerified]=useState(false)
 const [mail,setMail]=useState(''),[match,setMatch]=useState('')
 const ref=useRef<HTMLFormElement>(null), invalid=useRef<HTMLInputElement|null>(null)
 const title=useRef<HTMLHeadingElement>(null)
 const first=useRef(true)
 useEffect(()=>{
   if(first.current){first.current=false;return}
   title.current?.focus({preventScroll:true})
   ref.current?.closest('main')?.scrollIntoView({block:'start',behavior:'instant'})
   invalid.current?.reportValidity()
   invalid.current=null
 },[step])
 function move(next:number){back(next<step);go(next)}
 function field(name:string){return ref.current!.elements.namedItem(name) as HTMLInputElement}
 function check(){
   const pass=field('password').value,confirm=field('confirm')
   const mismatch=pass!==confirm.value
   confirm.setCustomValidity(mismatch?'비밀번호가 일치하지 않아요.':'')
   setMatch(!confirm.value?'':mismatch?'비밀번호가 일치하지 않아요.':pass.length>=8?'비밀번호가 일치합니다.':'')
   const email=field('email')
   const bad=email.value&&!contactValue('email',email.value)
   email.setCustomValidity(bad?'이메일 주소를 확인해 주세요.':'')
   setMail(email.validationMessage&&email.value?'이메일 주소를 확인해 주세요.':'')
 }
 function advance(){
   if(!preview&&(!verified||!field('grant').value)){move(0);return false}
   check()
   const name=field('name')
   name.setCustomValidity(name.value.trim()?'':'이름을 입력해 주세요.')
   const birth=['year','month','day'].map(k=>field(k).value.padStart(2,'0')).join('-')
   const day=field('day'), date=new Date(birth), today=new Date(Date.now()+32400000).toISOString().slice(0,10)
   day.setCustomValidity(!Number.isFinite(+date)||date.toISOString().slice(0,10)!==birth||birth<'1900-01-01'?'생년월일을 확인해 주세요.':birth>String(+today.slice(0,4)-14)+today.slice(4)?'만 14세부터 가입할 수 있어요.':'')
   for(let i=0;i<=step;i++){
     const panel=ref.current!.querySelectorAll<HTMLElement>('.joinPanel')[i]
     for(const input of Array.from(panel.querySelectorAll('input'))){
       if(!input.checkValidity()){
         if(i!==step){invalid.current=input;move(i)}else input.reportValidity()
         return false
       }
     }
   }
   if(step<2){move(step+1);return false}
   return true
 }
 return <form className="joinFlow" ref={ref} action={submitAccount} noValidate onSubmit={e=>{if(!advance())e.preventDefault()}}
 onKeyDown={e=>{if(step<2&&e.key==='Enter'&&!e.defaultPrevented&&!e.nativeEvent.isComposing&&e.target instanceof HTMLInputElement){e.preventDefault();advance()}}}
 onInput={e=>{
   const input=e.target as HTMLInputElement
   if(['email','password','confirm'].includes(input.name))check()
   if(input.value.length===input.maxLength&&/^\d+$/.test(input.value)&&['year','month'].includes(input.name)){
     const next=field(input.name==='year'?'month':'day')
     next.focus();next.select()
   }
 }}>
 <input type="hidden" name="apply" value={intent}/><input type="hidden" name="view" value={returnView}/><input type="hidden" name="return" value={returnDocument}/>
 <div className="joinBar"><div style={{width:((step+1)*100/3)+'%'}}/></div>
 <div className="joinTop">
 {step>0&&<button type="button" aria-label="이전 단계" onClick={()=>move(step-1)}><ChevronLeft size={21}/></button>}
 <h2 tabIndex={-1} ref={title} aria-live="polite">{(preview?['기본 정보','계정 정보','가입 동의']:['휴대전화 인증','기본 정보','계정 설정'])[step]}</h2><small>{step+1} / 3</small>
 </div>
 <div className="joinBody" data-back={reverse}>
 {!preview&&<div className="joinPanel" hidden={step!==0}>
 <PhoneField channels={channels} preview={false} reset={false} phoneOnly onVerified={ok=>{setVerified(ok);if(ok)move(1);else move(0)}}/>
 </div>}
 <div className="joinPanel" hidden={step!==(preview?0:1)}>{<label>이름<input name="name" autoComplete="name" placeholder="이름" required maxLength={40}/></label>}
        {<>
          <fieldset><legend>생년월일</legend><div className="birthFields">
            <input aria-label="출생 연도" required name="year" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" autoComplete="bday-year" placeholder="출생 연도"/>
            <input aria-label="월" required name="month" inputMode="numeric" maxLength={2} pattern="0?[1-9]|1[0-2]" autoComplete="bday-month" placeholder="월"/>
            <input aria-label="일" required name="day" inputMode="numeric" maxLength={2} pattern="0?[1-9]|[12][0-9]|3[01]" autoComplete="bday-day" placeholder="일"/>
          </div></fieldset>
          <fieldset><legend>성별</legend><div className="genderFields">
            {["여성","남성","기타"].map(g=><label key={g}><input type="radio" name="gender" value={g} required/><span>{g}</span></label>)}
          </div></fieldset>
        </>}
        {<Region required/>}
        </div>
 <div className="joinPanel" hidden={step!==(preview?1:2)}>
 <label>이메일<input type="email" name="email" autoComplete="email" required maxLength={254} placeholder="name@example.com" aria-describedby="deliveryHint"/>
 <small id="deliveryHint">심리검사 결과지 등 상담 자료를 받을 주소예요.</small>
 {mail&&<small role="alert">{mail}</small>}</label>
 <label>비밀번호<Password fresh/></label>
 <label>비밀번호 확인<Password fresh confirm/><small aria-live="polite" style={{color:match.includes('않아요')?'#984126':'#406750'}}>{match}</small></label>
 {!preview&&<Consent>{children}</Consent>}
 </div>
 {preview&&<div className="joinPanel" hidden={step!==2}>
 <PhoneField channels={channels} preview reset={false} phoneOnly/>
 <Consent>{children}</Consent>
 </div>}</div>
 {step<2?(preview||step>0||verified?<button key="next" type="button" onClick={advance}>다음</button>:null):<AuthButton disabled={needsCode} action="signup"/>}
 </form>
}
function Consent({children}:{children:ReactNode}){
 return <>
 <div style={{fontSize:14,lineHeight:2}}><a href="/terms" target="_blank" rel="noopener" style={{textDecoration:"underline"}}>서비스 이용약관 ↗</a> · <a href="/privacy" target="_blank" rel="noopener" style={{textDecoration:"underline"}}>개인정보처리방침 ↗</a></div>
 {<details className="accountPolicy"><summary>회원가입 개인정보 처리 안내</summary>{children}</details>}
          {<label className="ageCheck"><input name="privacy" type="checkbox" required/> 개인정보 수집·이용에 동의합니다. (필수)</label>}
          {<label className="ageCheck"><input name="age" type="checkbox" required/> 만 14세 이상입니다. (필수)</label>}
 </>
}
