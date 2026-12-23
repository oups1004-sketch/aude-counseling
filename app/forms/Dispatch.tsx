'use client'
import {Bell} from 'lucide-react'
import {useState,useEffect,useRef} from 'react'
import {useFormStatus} from 'react-dom'
function Submit({disabled,retry}:{disabled:boolean;retry?:string}){const {pending}=useFormStatus();return <button className="blue" disabled={pending||disabled}>{pending?'처리 중…':retry?'알림 보내기':'서류 요청하기'}</button>}
export default function Dispatch({preferred,docs,ready,action,name,retry}:{docs:{key:string,title:string,sign:boolean}[],preferred:string,ready:{email:boolean,kakao:boolean,sms:boolean},action:(data:FormData)=>Promise<void>,name:string,retry?:string}){
 const [mode,set]=useState(retry?preferred:'room'),[message,write]=useState(name+' 님, 안녕하세요.\n내 상담실에 도착한 서류를 확인하고 작성해 주세요.'),[count,tally]=useState(0)
 const ref=useRef<HTMLDetailsElement>(null)
 useEffect(()=>{if(!retry&&ref.current&&new URLSearchParams(location.search).has('new'))ref.current.open=true},[retry])
 return <details ref={ref} className={retry?'notifyAgain':undefined}><summary>{retry?<><Bell size={16} aria-hidden="true"/> 알림 다시 보내기</>:'＋ 서류 요청'}</summary>
 <form action={action} className="dispatch">
 {retry?<input name="retry" value={retry} type="hidden"/>:<><strong>서류 선택</strong>{docs.map(d=><label key={d.key}><input type="checkbox" name="forms" value={d.key} onChange={e=>tally(count+(e.target.checked?1:-1))}/>{d.title}{d.sign?' · 서명':''}</label>)}
 <label><input type="checkbox" defaultChecked name="video"/> 화상상담 안내 포함</label></>}
 <strong>알림 방법</strong>{!retry&&<label><input type="radio" name="mode" value="room" checked={mode==='room'} onChange={()=>set('room')}/>서류함에만 등록</label>}<div className="bar">{[['kakao','카카오 알림톡'],['sms','문자'],['email','이메일']].map(([key,label])=><label key={key}><input type="radio" name="mode" checked={mode===key} value={key} onChange={()=>set(key)}/>{label}</label>)}</div>
 {mode==='email'&&<textarea aria-label="이메일 안내 문구" name="message" maxLength={900} rows={4} value={message} onChange={e=>write(e.target.value)}/>}
 {mode!=='room'&&<><small>{mode==='kakao'?'알림톡 예시 · 승인 템플릿에 따라 달라질 수 있습니다.':mode==='sms'?'문자 미리보기':'이메일 미리보기'}</small>
 <div className={'mock '+mode}><div><strong>아우데</strong>{'\n'+(mode==='email'?message:mode==='sms'?'내 상담실에 새 안내가 있습니다.':'내 상담실에 작성할 서류가 도착했습니다. 로그인 후 확인해 주세요.')}<b>내 상담실 열기</b></div></div>
 {!ready[mode as 'email'|'kakao'|'sms']&&<small role="status">{mode==='email'?'이메일 발송 설정과 인증된 이메일이 필요합니다.':mode==='sms'?'문자 발송 설정과 인증된 휴대전화가 필요합니다.':'서류용 승인 템플릿과 인증된 휴대전화가 필요합니다.'} 미리보기만 가능합니다.</small>}</>}
 <Submit retry={retry} disabled={(mode==='sms'&&!ready.sms)||(!retry&&!count)||(mode==='email'&&(!ready.email||!message.trim()))||(mode==='kakao'&&!ready.kakao)}/>
 </form></details>
}
