'use client'
import {useEffect,useState,useRef} from 'react'
import {kakaoAdmin} from '../../office-contact'
import {ExternalLink,Send,Wallet} from 'lucide-react'
import AlertTemplates from './AlertTemplates'
import type {Template} from './templates'
import {ordered} from '../../lib/alert-ids'
import {fields,usable} from './fields'
type Member={name:string;phone:string;case_no:string;linked_case?:string;slots:string[]}
type Row={date:string;to:string;type:string;code:string;manual:boolean;template?:string;detail?:string;reason?:string;replacement?:boolean}
const modes=['ata','sms']
const names=['알림톡','문자']
const digits=(s:string)=>s.replace(/\D/g,'')
async function request(view:string,body?:unknown){
 try{return await (await fetch('/api/admin/dispatch?view='+view,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'})).json()}catch{return {error:'연결 오류 · 발송 내역을 확인해 주세요.'}}
}
export default function Dispatch({items,error}:{items:Template[],error:string}){
 const [tab,T]=useState(0),[mode,M]=useState(0),[q,Q]=useState(''),[who,W]=useState<Member>(),[members,L]=useState<Member[]>([])
 const [id,I]=useState(''),[values,V]=useState<Record<string,string>>({}),[text,X]=useState(''),[fallback,F]=useState(false)
 const [cash,C]=useState('조회 중'),[rows,R]=useState<Row[]>([]),[note,N]=useState(''),[history,H]=useState(''),[busy,B]=useState(false)
 const picker=useRef<HTMLDialogElement>(null)
 const [group,G]=useState(0),[term,S]=useState('')
 const found=members.filter(m=>m.phone&&(group===1||m.linked_case)&&[m.name,m.case_no,digits(m.phone)].some(v=>v?.toLowerCase().includes(term.trim().toLowerCase().replace(/^(010)[ -]/,'$1').replace(/^(010\d{4})-/,'$1'))))
 function select(m?:Member){W(m);Q(m?'':digits(term));V(m?{이름:m.name}:{});N('');picker.current?.close()}
 const lock=useRef(false)
 const list=ordered(items.filter(usable)),t=list.find(a=>a.templateId===id),keys=fields(t)
 const to=digits(who?.phone||q),valid=!!(who||/^[0-9 -]+$/.test(q))&&/^010\d{8}$/.test(to)
 const finalValues=Object.fromEntries(Object.entries(values).map(([k,v])=>[k, /일시/.test(k)?v.replace(/^(\d+)-(\d+)-(\d+)T/,'$1년 $2월 $3일 '):v]))
 const preview=mode?text:t?.content?.replace(/#\{([^}]+)\}/g,(x,k)=>finalValues[k]?.trim()||x)||''
 const ready=valid&&(mode?!!text.trim()&&text.length<=(1000):!!t&&keys.every(k=>values[k]?.trim()))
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
 const d=await request('send',{mode:modes[mode],to,id,text,values:finalValues,fallback})
 if(d.accepted){X('');Q('');W(undefined);choose('');balance();N('발송 요청을 접수했습니다. 최종 결과는 발송 내역에서 확인해 주세요.')}
 else N(d.error||'발송 내역을 확인해 주세요.')
 B(false);lock.current=false
 }
 return <main className="audeAlerts" data-office-busy={busy}>
 <header><h1>발송 관리</h1><span><Wallet size={16}/> 솔라피 잔액 <b>{cash}</b></span><a href={kakaoAdmin} target="_blank" rel="noopener noreferrer">채널 관리자센터 <ExternalLink size={14}/></a></header>
 <div className="dispatchTabs">{['메시지 발송','템플릿 관리','발송 내역'].map((v,i)=><button disabled={busy} key={v} aria-pressed={tab===i} onClick={()=>T(i)}>{v}</button>)}</div>
 {tab===1?<>{error&&<p role="alert">{error}</p>}<AlertTemplates items={items} choose={choose}/></>:tab===2?<><p>{history||'솔라피 최근 50건 · 수신번호 끝 4자리'}</p>{!history&&rows.map((r,i)=><details key={i}><summary className="sendRow"><small>{new Date(r.date).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}</small><span>•••• {r.to}</span><span>{items.find(a=>a.templateId===r.template)?.name||r.type} · {r.manual?'직접':'기타'}</span><b>{String(r.code)==='4000'?'전달 완료':String(r.code)==='2000'?'접수': '상태 '+(r.code||'확인 중')}</b></summary><article><strong>{r.type} · {r.reason||r.code}</strong>{r.replacement&&' · 대체발송'}<p>{r.detail===undefined?'본문 조회를 위해 중계 서버 업데이트가 필요합니다.':r.detail||'인증 정보 보호 또는 본문 미제공'}</p></article></details>)}</>:<div className="compose">
 <fieldset disabled={busy}>
 <label>받는 사람<button type="button" className="receiver" onClick={()=>{G(0);S('');picker.current?.showModal()}}>{who?who.name+' · '+who.phone:q||'내담자 검색 또는 번호 직접 입력'} <span>⌄</span></button></label>
 <dialog ref={picker} className="receiverDialog" aria-label="받는 사람 선택">
 <header><strong>받는 사람 선택</strong><button aria-label="닫기" onClick={()=>picker.current?.close()}>×</button></header>
 <div className="sendModes">{['내담자','전체 회원','직접 입력'].map((v,i)=><button key={i} aria-pressed={i===group} onClick={()=>{G(i);S('')}}>{v}</button>)}</div>
 <input autoFocus inputMode={group===2?'tel':'text'} aria-label="수신자 검색 또는 직접 입력" placeholder={group===2?'010 휴대전화 번호':'이름, 사례번호, 전화번호 검색'} value={term} onChange={e=>S(e.target.value)}/>
 {group===2?<button className="sendBlue" disabled={!/^[0-9 -]+$/.test(term)||!/^010\d{8}$/.test(digits(term))} onClick={()=>select()}>번호 선택</button>:<div className="peopleChoices">{found.length?found.map((m,i)=><button key={i} onClick={()=>select(m)}><strong>{m.name}</strong><small>{m.case_no}</small><span>•••• {digits(m.phone).slice(-4)}</span></button>):<p>해당하는 {group?'회원':'연결된 내담자'}이 없습니다.</p>}</div>}
 </dialog>
 <div className="sendModes">{names.map((v,i)=><button key={i} aria-pressed={mode===i} onClick={()=>{M(i);N('');F(false)}}>{v}</button>)}</div>
 {!mode?<>{error&&<p role="alert">{error}</p>}<label>알림톡 템플릿<select value={id} onChange={e=>choose(e.target.value)}><option value="">승인된 템플릿 선택</option>{list.map(a=><option key={a.templateId} value={a.templateId}>{a.name}</option>)}</select></label>
 {keys.map(k=><div key={k}><label>{({변경전일시:'변경 전 일시',변경후일시:'변경 후 일시',예약일시:'예약 일시',상담일시:'상담 일시',상담방식:'상담 방식',진행방식:'진행 방식',신청항목:'신청 항목'} as Record<string,string>)[k.replace(/\s/g,'')]||k}
 <input type={/일시/.test(k)?'datetime-local':'text'} maxLength={120} value={values[k]||''} onChange={e=>V({...values,[k]:e.target.value})}/></label>
 {/일시/.test(k)&&!!who?.slots?.length&&<select className="loadSlot" aria-label={k+' 예약 불러오기'} value="" onChange={e=>V({...values,[k]:e.target.value})}><option value="">등록된 예약에서 불러오기</option>{who.slots.map((slot,i)=><option key={i} value={slot}>{slot.replace('T',' ')}</option>)}</select>}</div>)}
 <label><input type="checkbox" checked={fallback} onChange={e=>F(e.target.checked)}/> 실패 시 문자 대체발송</label></>:<>
 <label>내용<textarea rows={7} maxLength={1000} placeholder="안내할 내용을 입력해 주세요." value={text} onChange={e=>X(e.target.value)}/></label>
 <small>{text.length}자 · {'070-4507-1330 · 길이에 따라 단문 또는 장문'}</small></>}
 <button className="sendBlue" disabled={!ready} onClick={send}><Send size={16}/> {busy?'접수 중…':'발송 전 확인'}</button>
 <div role="status">{note}</div></fieldset>
 <div className="sendPreview"><small>수신 화면 미리보기</small><h3>{mode===1?'070-4507-1330':'아우데심리상담센터'}</h3><div>{preview||'작성한 내용이 여기에 표시됩니다.'}{!mode&&t&&<>{t.extra&&<p>{t.extra}</p>}{t.buttons?.map((b,i)=><span key={i}>{b.buttonName}</span>)}</>}</div></div>
 </div>}
 </main>
}
