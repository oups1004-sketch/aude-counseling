'use client'
import {useEffect,useState,useRef} from 'react'
import {ExternalLink,Send,Wallet} from 'lucide-react'
import AlertTemplates from './AlertTemplates'
import type {Template} from './templates'
import {fields,usable} from './fields'
type Member={name:string;phone:string;case_no:string}
type Row={date:string;to:string;type:string;code:string;manual:boolean;template?:string}
const modes=['ata','bms','sms']
const names=['알림톡','카카오톡 자유 작성','문자']
const digits=(s:string)=>s.replace(/\D/g,'')
async function request(view:string,body?:unknown){
 try{return await (await fetch('/api/admin/dispatch?view='+view,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'})).json()}catch{return {error:'연결 오류 · 발송 내역을 확인해 주세요.'}}
}
export default function Dispatch({items,error}:{items:Template[],error:string}){
 const [tab,T]=useState(0),[mode,M]=useState(0),[q,Q]=useState(''),[who,W]=useState<Member>(),[members,L]=useState<Member[]>([])
 const [id,I]=useState(''),[values,V]=useState<Record<string,string>>({}),[text,X]=useState(''),[fallback,F]=useState(false)
 const [cash,C]=useState('조회 중'),[rows,R]=useState<Row[]>([]),[note,N]=useState(''),[history,H]=useState(''),[busy,B]=useState(false)
 const lock=useRef(false)
 const list=items.filter(usable),t=list.find(a=>a.templateId===id),keys=fields(t)
 const to=digits(who?.phone||q),valid=!!(who||/^[0-9 -]+$/.test(q))&&/^010\d{8}$/.test(to)
 const preview=mode?text:t?.content?.replace(/#\{([^}]+)\}/g,(x,k)=>values[k]?.trim()||x)||''
 const ready=valid&&(mode?!!text.trim()&&text.length<=(mode===1?1300:1000):!!t&&keys.every(k=>values[k]?.trim()))
 function balance(){request('balance').then(d=>C(typeof d.balance==='number'?d.balance.toLocaleString('ko-KR')+'원':d.error||'조회 불가'))}
 useEffect(()=>{balance();request('members').then(d=>{if(Array.isArray(d.members))L(d.members);else N('회원 조회 실패 · 번호를 직접 입력해 주세요.')})},[])
 useEffect(()=>{if(tab!==2)return
 let live=true
 H('조회 중')
 request('history').then(d=>{if(live){R(d.rows||[]);H(d.error||(!d.rows?.length?'발송 내역이 없습니다.':''))}})
 return ()=>{live=false}
 },[tab])
 function choose(key:string){I(key);M(0);T(0);F(false);V(who?{이름:who.name}:{});N('')}
 async function send(){
 if(!ready||lock.current||!confirm([who?.name||'',to,names[mode],preview,fallback&&!mode?'실패 시 문자 대체발송':'','유료 메시지 1건을 발송할까요?'].filter(Boolean).join('\n\n')))return
 lock.current=true;B(true);N('')
 const d=await request('send',{mode:modes[mode],to,id,text,values,fallback})
 if(d.accepted){X('');Q('');W(undefined);choose('');balance();N('발송 요청을 접수했습니다. 최종 결과는 발송 내역에서 확인해 주세요.')}
 else N(d.error||'발송 내역을 확인해 주세요.')
 B(false);lock.current=false
 }
 return <main className="audeAlerts" data-office-busy={busy}>
 <header><h1>발송 관리</h1><span><Wallet size={16}/> 솔라피 잔액 <b>{cash}</b></span><a href="https://center-pf.kakao.com/" target="_blank" rel="noopener noreferrer">카카오 채널 열기 <ExternalLink size={14}/></a></header>
 <div className="dispatchTabs">{['메시지 발송','템플릿 관리','발송 내역'].map((v,i)=><button disabled={busy} key={v} aria-pressed={tab===i} onClick={()=>T(i)}>{v}</button>)}</div>
 {tab===1?<>{error&&<p role="alert">{error}</p>}<AlertTemplates items={items} choose={choose}/></>:tab===2?<><p>{history||'솔라피 최근 50건 · 수신번호 끝 4자리'}</p>{!history&&rows.map((r,i)=><div className="sendRow" key={i}><small>{new Date(r.date).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}</small><span>•••• {r.to}</span><span>{items.find(a=>a.templateId===r.template)?.name||r.type} · {r.manual?'직접':'기타'}</span><b>{String(r.code)==='4000'?'전달 완료':String(r.code)==='2000'?'접수': '상태 '+(r.code||'확인 중')}</b></div>)}</>:<div className="compose">
 <fieldset disabled={busy}>
 <label>받는 사람<input autoComplete="off" placeholder="이름, 사례번호 검색 또는 010 번호 입력" value={who?who.name+' · '+who.phone:q} onChange={e=>{Q(e.target.value);W(undefined);V({});N('')}}/></label>
 {!who&&q.trim()&&members.filter(m=>m.phone&&[m.name,m.case_no,digits(m.phone)].some(s=>s?.includes(q.trim()))).slice(0,5).map((m,i)=><button className="pickMember" key={i} onClick={()=>{W(m);V({이름:m.name})}}>{m.name} · {m.case_no} · {m.phone.slice(-4)}</button>)}
 <div className="sendModes">{names.map((v,i)=><button key={i} aria-pressed={mode===i} onClick={()=>{M(i);N('');F(false)}}>{v}</button>)}</div>
 {!mode?<>{error&&<p role="alert">{error}</p>}<label>알림톡 템플릿<select value={id} onChange={e=>choose(e.target.value)}><option value="">승인된 템플릿 선택</option>{list.map(a=><option key={a.templateId} value={a.templateId}>{a.name}</option>)}</select></label>
 {keys.map(k=><label key={k}>{k}<input maxLength={120} value={values[k]||''} onChange={e=>V({...values,[k]:e.target.value})}/></label>)}
 <label><input type="checkbox" checked={fallback} onChange={e=>F(e.target.checked)}/> 실패 시 문자 대체발송</label></>:<>
 <label>내용<textarea rows={7} maxLength={mode===1?1300:1000} placeholder="안내할 내용을 입력해 주세요." value={text} onChange={e=>X(e.target.value)}/></label>
 <small>{text.length}자 · {mode===1?'채널 친구 전용 · 친구 여부 미확인 · 문자 대체 없음':'070-4507-1330 · 길이에 따라 단문 또는 장문'}</small></>}
 <button className="sendBlue" disabled={!ready} onClick={send}><Send size={16}/> {busy?'접수 중…':'발송 전 확인'}</button>
 <div role="status">{note}</div></fieldset>
 <div className="sendPreview"><small>수신 화면 미리보기</small><h3>{mode===2?'070-4507-1330':'아우데심리상담센터'}</h3><div>{preview||'작성한 내용이 여기에 표시됩니다.'}{!mode&&t&&<>{t.extra&&<p>{t.extra}</p>}{t.buttons?.map((b,i)=><span key={i}>{b.buttonName}</span>)}</>}</div></div>
 </div>}
 </main>
}
