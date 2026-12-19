'use client'
import {useState,useRef} from 'react'
import {Eye,EyeOff,LogOut} from 'lucide-react'
import {unlockProfile,submitAccount,requestProfileCode} from './actions'
import Region from './Region'

export function Password({fresh=false,confirm=false}:{fresh?:boolean;confirm?:boolean}){
 const [caps,warn]=useState(false),[show,toggle]=useState(false)
 function check(e:React.KeyboardEvent){warn(e.getModifierState('CapsLock'))}
 return <span style={{display:'grid',position:'relative'}}>
 <input aria-label={confirm?'비밀번호 확인':fresh?'새 비밀번호':'비밀번호'} style={{paddingRight:48,width:'100%',boxSizing:'border-box'}} name={confirm?'confirm':'password'} type={show?'text':'password'} autoComplete={fresh?'new-password':'current-password'} required minLength={8} maxLength={128} placeholder="8자 이상" onBlur={()=>warn(false)} onKeyDown={check} onKeyUp={check}/>
 <button type="button" style={{position:'absolute',right:2,top:2,height:40,width:40,background:'transparent',color:'#655f55',padding:0,border:0,margin:0}} aria-label={show?'비밀번호 숨기기':'비밀번호 보기'} onClick={()=>toggle(!show)}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button>
 {caps&&<small role="status" style={{color:'#ad520d'}}>Caps Lock이 켜져 있습니다.</small>}</span>
}
export function Exit({withdraw=false}:{withdraw?:boolean}){
 const ref=useRef<HTMLDialogElement>(null)
 if(!withdraw)return <div className="arExit"><form action={submitAccount}><button name="action" value="logout"><LogOut size={15} aria-hidden="true"/>로그아웃</button></form></div>
 return <div className="arExit arWithdraw">
 <button onClick={()=>ref.current?.showModal()}>회원탈퇴</button>
 <dialog ref={ref} aria-label="회원탈퇴"><h2>회원 탈퇴를 진행할까요?</h2><p>탈퇴하면 내 상담실을 이용할 수 없습니다. 상담·거래 기록 중 보관이 필요한 정보는 별도 검토 후 파기됩니다.</p>
 <form action={submitAccount}><label><input type="checkbox" name="confirmWithdrawal" required/> 탈퇴에 동의합니다.</label>
 <div><button type="button" onClick={()=>ref.current?.close()}>취소</button>　<button style={{color:'#ad3636'}} name="action" value="withdraw">탈퇴하기</button></div></form></dialog></div>
}
type Info={name:string;phone:string;email?:string;delivery_email?:string;gender?:string;birth_date?:string;region?:string}
export function Profile({m,channel}:{m:Info;channel:'kakao'|'sms'|null}){
 const [edit,set]=useState(false),[phone,change]=useState(m.phone||''),[busy,wait]=useState(false),[ticket,save]=useState(''),[msg,note]=useState('')
 const modal=useRef<HTMLDialogElement>(null)
 const [proof,grant]=useState('')
 const email=m.delivery_email||m.email||''
 const changed=phone.replace(/[- ]/g,'')!==(m.phone||'').replace(/[- ]/g,'')
 if(!edit)return <><dl className="arData">{[['이름',m.name],['생년월일',m.birth_date],['성별',m.gender],['휴대전화',m.phone?.replace(/^(010)(....)(....)$/,'$1-$2-$3')],['수신 이메일',email],['거주지역',m.region]].map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value||'미등록'}</dd></div>)}</dl><button className="arEdit" onClick={()=>{note('');modal.current?.showModal()}}>내 정보 수정</button>
 <dialog ref={modal} className="arUnlock" aria-labelledby="unlockTitle" onClose={()=>modal.current?.querySelector('form')?.reset()}>
 <form onSubmit={async e=>{
  e.preventDefault();if(busy)return
  const form=e.currentTarget
  wait(true);note('')
  try{
   const result=await unlockProfile(String(new FormData(form).get('password')||''))
   form.reset()
   if(!modal.current?.open)return
   if(result==='limited')note('잠시 후 다시 시도해 주세요.')
   else if(!result)note('현재 비밀번호를 확인해 주세요.')
   else{grant(result);modal.current.close();set(true)}
  }catch{note('연결을 확인하고 다시 시도해 주세요.')}finally{wait(false)}
 }}>
 <h2 id="unlockTitle">본인 확인</h2><p>회원정보 보호를 위해 현재 비밀번호를 입력해 주세요.</p><Password/>
 {msg&&<p role="alert">{msg}</p>}<footer><button type="button" onClick={()=>modal.current?.close()}>취소</button><button disabled={busy}>{busy?'확인 중…':'확인'}</button></footer></form></dialog></>
 return <form action={submitAccount} className="arEditForm">
 <input type="hidden" name="action" value="profile"/>
 <label>이름<input required name="name" maxLength={40} defaultValue={m.name}/></label>
 <label>생년월일<input required type="date" name="birth" defaultValue={m.birth_date}/></label>
 <label>성별<select name="gender" required defaultValue={m.gender||''}><option disabled value="">선택</option>{['남성','여성','기타'].map(x=><option key={x}>{x}</option>)}</select></label>
 <label>결과지 수신 이메일<input required type="email" name="email" maxLength={254} defaultValue={email}/></label>
 {m.email&&<small>로그인 이메일은 {m.email}로 유지됩니다.</small>}
 <label>휴대전화<input type="tel" name="phone" value={phone} readOnly={!channel||busy} onChange={e=>{change(e.target.value);save('');note('')}}/></label>
 {!channel&&<small>휴대전화 변경은 번호 인증 서비스 연결 후 가능합니다.</small>}
 {channel&&changed&&<><button type="button" disabled={busy} onClick={async()=>{
 wait(true);const key=await requestProfileCode(phone).catch(()=>'');save(key);wait(false);note(key?'3분 안에 인증번호를 입력해 주세요.':'발송하지 못했어요. 번호를 확인하고 잠시 후 다시 시도해 주세요.')
 }}>새 번호 인증</button><small role="status">{msg}</small><input type="hidden" name="ticket" value={ticket}/><input required name="code" inputMode="numeric" autoComplete="one-time-code" placeholder="인증번호" aria-label="인증번호"/></>}
 <details><summary>거주지역 변경 · {m.region||'미등록'}</summary><Region/>{m.region&&<label><input type="checkbox" name="clearRegion"/> 지역 정보 삭제</label>}</details>
 <input type="hidden" name="proof" value={proof}/><small>본인 확인 후 10분 이내에 저장해 주세요.</small>
 <div><button type="button" onClick={()=>{set(false);change(m.phone||'');save('');note('')}}>취소</button>　<button disabled={busy||changed&&!ticket}>저장</button></div>
 </form>
}
