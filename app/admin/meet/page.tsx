'use client'
import {FormEvent,useEffect,useState} from 'react'
import Link from 'next/link'
import './meet.css'
import {ArrowLeft,Video,CheckCircle2,ExternalLink} from 'lucide-react'
const callback='https://www.audecounseling.com/api/admin/meet/callback'
type Status={configured:boolean;connected:boolean}
export default function MeetSettingsPage(){
 const [status,setStatus]=useState<Status>(),[error,setError]=useState(''),[notice,setNotice]=useState(''),[saving,setSaving]=useState(false)
 const [editing,setEditing]=useState(false),[clientId,setClientId]=useState(''),[clientSecret,setClientSecret]=useState('')
 useEffect(()=>{
  let active=true
  fetch('/api/admin/meet',{cache:'no-store'}).then(async r=>{
   const data=await r.json()
   if(!r.ok)throw Error(data.error)
   if(active){setStatus(data);setEditing(!data.configured)}
  }).catch(e=>{if(active)setError(e.message)})
  const result=new URLSearchParams(location.search).get('result')
  if(result==='connected')setNotice('Google 계정이 연결됐어요.')
  if(result==='failed')setError('Google 계정 연결을 완료하지 못했어요. OAuth 설정을 확인하고 다시 연결해 주세요.')
  return ()=>{active=false}
 },[])
 async function save(e:FormEvent){
  e.preventDefault()
  if(saving)return
  if(status?.configured&&!confirm('기존 Google 계정 연결을 새 설정으로 변경할까요?'))return
  setSaving(true);setError('');setNotice('')
  try{
   const r=await fetch('/api/admin/meet',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({clientId,clientSecret})})
   const data=await r.json()
   if(!r.ok)throw Error(data.error)
   setStatus(data);setEditing(false);setClientId('');setClientSecret('');setNotice('저장했어요. Google 계정을 연결해 주세요.')
  }catch(e){setError((e as Error).message)}finally{setSaving(false)}
 }
 return <main className="adminShell adminDesign opsWorkspace meetSettings"><section className="adminDashboard workspacePage">
  <Link href="/admin/settings" className="meetBack"><ArrowLeft size={16}/> 설정</Link>
  <div className="meetCard">
   <div className="meetCardHead"><Video size={25}/><div><h1>Google Meet 연결</h1><p>일정 등록 시 회의 링크를 자동으로 만들어요.</p></div></div>
   {status&&<div className="meetStatus" data-connected={status.connected}><CheckCircle2 size={17}/>{status.connected?'계정 연결됨':status.configured?'계정 승인 필요':'연결 전'}</div>}
   {error&&<p className="opsError" role="alert">{error}</p>}{notice&&<p className="opsNotice" role="status">{notice}</p>}
   {status&&editing&&<><details className="meetHelp" ><summary>Google Cloud 설정 방법</summary>
    <ol><li><a href="https://console.cloud.google.com/apis/library/meet.googleapis.com" target="_blank" rel="noreferrer">Google Meet API 사용 설정 <ExternalLink size={13}/></a></li>
    <li><a href="https://console.cloud.google.com/auth/audience" target="_blank" rel="noreferrer">Google Auth Platform 설정 <ExternalLink size={13}/></a> · 내부(Internal)는 해당 Workspace 조직 계정만 사용 가능해요. 일반 Google 계정은 외부(External)를 선택하고 테스트 사용자에 대표 계정을 추가해 주세요. 외부 테스트 상태의 회의 생성 권한은 7일 후 만료될 수 있어요.</li>
    <li><a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noreferrer">OAuth 클라이언트 만들기 <ExternalLink size={13}/></a> · 웹 애플리케이션 선택</li>
    <li>승인된 리디렉션 URI에 아래 주소를 추가해 주세요.<div className="meetCallback"><code>{callback}</code><button type="button" onClick={()=>navigator.clipboard.writeText(callback).then(()=>setNotice('주소를 복사했어요.')).catch(()=>setError('주소를 직접 복사해 주세요.'))}>복사</button></div></li>
    <li>발급된 값을 아래에 입력해 주세요.</li></ol></details>
    <form className="opsForm" onSubmit={save}><label>클라이언트 ID<input value={clientId} onChange={e=>setClientId(e.target.value)} required autoComplete="off" placeholder="…apps.googleusercontent.com"/></label>
     <label>클라이언트 보안 비밀번호<input value={clientSecret} onChange={e=>setClientSecret(e.target.value)} required type="password" autoComplete="new-password"/></label>
     <button type="submit" className="opsPrimary" disabled={saving}>{saving?'저장 중…':'저장'}</button>
     {status.configured&&<button type="button" onClick={()=>setEditing(false)}>닫기</button>}
    </form></>}
   {status?.configured&&!editing&&<><form action="/api/admin/meet/connect" method="post"><button className="opsPrimary">{status.connected?'Google 계정 다시 연결':'Google 계정 연결'}</button></form>
    <button className="meetTextButton" onClick={()=>setEditing(true)}>연결 설정 변경</button></>}
   <small>상담자 계정의 회의 생성 권한만 사용해요. 내담자 정보는 Google에 전달하지 않아요.</small>
  </div>
 </section></main>
}

