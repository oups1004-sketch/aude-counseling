'use client'
import Region from '../account/Region'
import {RotateCcw,PenLine} from 'lucide-react'
import {contactValue} from '../account/contact'
import {useFormStatus} from 'react-dom'
import Family,{ScoreScale} from './Family'
import Attachment from '../Attachment'
import {useState,useRef,useEffect} from 'react'
import {type Doc,type Answers,type Receipt,visible,fieldKey,options} from './model'
import './forms.css'
import {prose} from './Prose'
function refundText(value:string){
 return value.split(/(2시간|20분|100%|70%|50%|증빙자료|전액 환불)/g).map((part,i)=>i%2?<mark key={i}>{part}</mark>:part)
}
function RefundTable({label}:{label:string}){
 const [head,...rows]=label.split('\n').map(row=>row.split(' | '))
 return <table className="auRefund"><thead><tr>{head.map(cell=><th scope="col" key={cell}>{cell}</th>)}</tr></thead>
 <tbody>{rows.map(([reason,amount])=><tr key={reason}><td>{refundText(reason)}</td><td>{refundText(amount)}</td></tr>)}</tbody></table>
}
export function upload(file:File|undefined,cb:(s:string)=>void,img=false){
 cb('')
 if(!file)return
 if(file.size>(img?180000:500000)||!(img?['image/png','image/jpeg']:['image/png','image/jpeg','application/pdf']).includes(file.type))return alert('파일 형식과 용량을 확인해 주세요.')
 const reader=new FileReader();reader.onload=()=>cb(String(reader.result));reader.readAsDataURL(file)
}
function DeferredAnswer({field,option}:{field:{name:string;required?:boolean;maxLength:number;'aria-label':string};option:string}){
 const [later,choose]=useState(false)
 return <>
 <textarea {...field} rows={3} name={later?undefined:field.name} required={!later&&field.required}
  className={later?'goalDeferred':undefined} onFocus={()=>choose(false)} onPointerDown={()=>choose(false)} onInput={()=>choose(false)}/>
 <div className="auRow"><label><input type="checkbox" name={field.name} value={option} checked={later} onChange={e=>choose(e.target.checked)}/>{option}</label></div>
 </>
}
function Attach({name,required}:{name:string,required?:boolean}){
 const [src,set]=useState('')
 const field=useRef<HTMLInputElement>(null)
 useEffect(()=>{const el=field.current;if(el)el.setCustomValidity(el.files?.length&&!src?'첨부 파일을 확인하세요.':'')},[src])
 return <><Attachment inputRef={field} caption="파일 첨부" required={required} accept=".pdf,.jpg,.jpeg,.png" onChange={e=>{e.target.setCustomValidity(e.target.files?.length?"첨부 중이거나 파일이 올바르지 않습니다.":"");upload(e.target.files?.[0],set)}}/><small>PDF, JPG, PNG · 500KB 이하</small><input type="hidden" name={name} value={src}/></>
}
export function Fields({region,docs,record,preview=false,flow=false,email,summary,onBack}:{region?:string;onBack?:()=>void;summary?:string;email?:string;docs:Doc[],record?:Receipt,preview?:boolean,flow?:boolean}){
 const [step,go]=useState(0)
 const root=useRef<HTMLDivElement>(null)
 const {pending}=useFormStatus()
 const wizard=flow&&!record&&!preview
 const steps=['동의',docs[1]?.key==='assessment'?'검사 목적':'상담 주제',docs[1]?.key==='assessment'?'결과 활용':'상담 목표','나와 가족','희망 일정','신청 내용 확인']
 const [review,setReview]=useState<[string,string][]>([])
 const last=step===steps.length-1
 function move(n:number){
  if(pending||n>step&&step===0&&(a["privacy:consent"]?.[0]!=="동의"||a["privacy:sensitiveConsent"]?.[0]!=="동의"))return
  const el=root.current
  if(!el)return
  if(n>step){
   const invalid=Array.from(el.closest('form')!.querySelectorAll<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>('input,select,textarea')).find(x=>!x.closest('[hidden]')&&!x.validity.valid)
   if(invalid){invalid.reportValidity();return}
  }
  if(n===steps.length-1){
   const form=new FormData(el.closest('form')!)
   const rows:[string,string][]=[]
   for(const d of docs.slice(1))for(const f of visible(d,a)){
    const k=fieldKey(d,f)
    const entries=f.id==='familyMembers'?form.getAll(k+'.index').map((id,i)=>String(form.getAll(k+'.relation')[i])+' · '+form.get(k+'.level.'+id)):form.getAll(k).map(String).filter(Boolean)
    if(entries.length)rows.push([f.label,entries.join(', ')])
   }
   setReview(rows)
  }
  go(n)
  requestAnimationFrame(()=>{
   el.focus({preventScroll:true})
   el.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  })
 }
 useEffect(()=>{
  const form=root.current?.closest('form')
  if(!wizard||!form||last)return
  function preventEarlySubmit(e:Event){e.preventDefault()}
  form.addEventListener('submit',preventEarlySubmit)
  return ()=>form.removeEventListener('submit',preventEarlySubmit)
 },[wizard,last])

 const [values,set]=useState<Answers>({})
 const a:Answers=record?.answers||(preview?{'privacy:historyConsent':['동의'],'privacy:sensitiveConsent':['동의'],...values}:values)
 return <div ref={root} className={wizard?'auForms applyFlow':'auForms'} tabIndex={wizard?-1:undefined}
 onKeyDown={e=>{if(wizard&&!last&&e.key==='Enter'&&e.target instanceof HTMLInputElement&&!e.nativeEvent.isComposing){e.preventDefault();move(step+1)}}}>
 {wizard&&<div className="flowHead"><div aria-live="polite"><strong>{steps[step]}</strong><span>{step+1} / {steps.length}</span></div><div className="flowTrack"><i style={{width:((step+1)/steps.length*100)+'%'}}/></div></div>}
 {docs.map(d=>{
 const gated=!record&&!preview&&docs[0].key==='privacy'&&d.key!=='privacy'&&(a['privacy:consent']?.[0]!=='동의'||a['privacy:sensitiveConsent']?.[0]!=='동의')
 if(gated&&!wizard)return null
 const sets=[{index:0,fields:[] as Doc['fields']}]
 for(const f of visible(d,wizard?{...a,'privacy:historyConsent':['동의']}:a)){
  if(wizard&&d.key!=='privacy'&&f.type==='제목')sets.push({index:sets.length,fields:[]})
  if(wizard&&d.key==='privacy'&&['historyInfo','historyConsent'].includes(f.id))continue
  sets[sets.length-1].fields.push(f)
 }
 if(wizard&&sets[2]&&d.fields.some(item=>item.optionalHistory)){
  const group=sets[2].fields,index=group.findIndex(item=>item.optionalHistory)
  group.splice(index<0?group.length:index,0,{id:'historyToggle',type:'안내문',label:''})
 }
 return <article className={d.key==='session'&&d.rev===2026123001?'auSession':undefined} key={d.key} hidden={wizard&&(d.key==='privacy'?step!==0:step===0)}><h2>{d.title}</h2>
 {sets.map(group=>!group.fields.length?null:<div className={wizard?'flowStep':undefined} key={group.index} hidden={wizard&&group.index!==step}>{group.fields.map(f=>{
 const k=fieldKey(d,f),values=a[k]||[],choice=f.type.includes('선택')||f.type==='동의'
 const title=<span style={{fontWeight:f.bold?750:undefined,textDecoration:f.underline?'underline':undefined}}>{f.id==='level'&&f.sensitive&&!record?'요즘 느끼는 어려움의 정도':f.label}</span>
 if(wizard&&f.id==='historyToggle'){
  const field='privacy:historyConsent'
  const on=a[field]?.[0]==='동의'
  return <div key={k} className="auField arHistory">
   <strong>상담·검사·진료 이력</strong> <small>선택</small>
   <div className="auRow"><label><input type="checkbox" name={field} value="동의" checked={on} onChange={e=>{
    const next:Answers={...a,[field]:e.target.checked?['동의']:[]}
    if(!e.target.checked)for(const item of d.fields)if(item.optionalHistory)delete next[fieldKey(d,item)]
    set(next)
   }}/>{docs[0].fields.find(x=>x.id==='historyConsent')?.label}</label></div>
   <details><summary>수집 항목·이용 목적·보관 기간 보기</summary><p>{docs[0].fields.find(x=>x.id==='historyInfo')?.label}</p></details>
  </div>
 }
 if(d.key==='session'&&d.rev===2026123001){
  if(f.id==='brand')return <small key={k} className="auBrand">{f.label}</small>
  if(f.id==='refundTable')return <RefundTable key={k} label={f.label}/>
  if(f.id.startsWith('list-'))return <ul key={k}>{f.label.split('\n').map(line=><li key={line}>{f.id==='list-refund'?refundText(line):line}</li>)}</ul>
 }
 if(f.rich&&['제목','안내문'].includes(f.type))return <div key={k} className="paperBody">{prose(f.rich)}</div>
 if(wizard&&d.key!=='privacy'&&f.type==='제목')return null
 if(f.type==='제목')return <h3 key={k}>{title}</h3>
 if(f.type==='안내문')return <p key={k}>{title}</p>
 if(f.type==='이미지')return <img key={k} src={f.image} alt={f.label}/>
 const props={name:k,required:f.required,maxLength:f.max||2000,'aria-label':f.label}
 return <div key={k} className="auField">{title} {!f.required&&<small>{f.type==='동의'?'선택 동의':'선택'}</small>}
 {f.id==='familyMembers'?(record?<div>{values.length?values.map((line,i)=><p key={i}>{line}</p>):'—'}</div>:<Family name={k} required={f.required}/>):record?<p>{f.type==='파일'&&values[0]?<a download={'첨부.'+(values[0].includes('pdf')?'pdf':values[0].includes('png')?'png':'jpg')} href={values[0]}>첨부파일 저장</a>:values.join(', ')||'—'}</p>:wizard&&f.id==='region'?<Region required={f.required} field={k} initial={region}/>:wizard&&d.key==='counseling'&&f.id==='goal'?<DeferredAnswer field={props} option="아직 잘 모르겠어요."/>:wizard&&f.id==='job'?<input {...props} type="text" pattern=".*\S.*" placeholder="예: 회사원, 학생, 구직 중"/>:f.id==='deliveryEmail'?<><input {...props} type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} defaultValue={email||''} placeholder="name@example.com" onChange={e=>e.currentTarget.setCustomValidity(contactValue('email',e.target.value)?'':'이메일 주소를 정확히 입력해 주세요.')}/><small>심리검사 결과지와 상담 자료가 발송될 수 있어요. 본인만 사용하는 이메일 주소가 맞는지 확인해 주세요.</small></>:f.id==='level'&&f.sensitive?<ScoreScale name={k} label={f.label} required={f.required}/>:choice?<div className={f.optionalHistory?'auRow historyAnswers':'auRow'}>{options(f).map((o,i)=><label key={i}><input disabled={wizard&&f.optionalHistory&&a["privacy:historyConsent"]?.[0]!=="동의"} name={k} type={f.type==='복수 선택'?'checkbox':'radio'} value={o} required={f.type==='복수 선택'?!!f.required&&!values.length:f.type==='동의'||f.required} checked={values.includes(o)} onChange={e=>{
 const next={...a,[k]:f.type==='복수 선택'?e.target.checked?[...values,o]:values.filter(v=>v!==o):[o]}
 const keep=docs.flatMap(doc=>visible(doc,next).map(t=>fieldKey(doc,t)))
 for(const name of Object.keys(next))if(!keep.includes(name)) delete next[name]
 set(next)
 }}/>{o}</label>)}</div>:f.type==='장문형'?<textarea {...props} rows={3} placeholder={d.fields.some(x=>x.id==='callback')&&f.id==='reason'?'예) 사람들과 가까워지면 부담스러워서 피하게 돼요.':d.fields.some(x=>x.id==='callback')&&f.id==='goal'?'예) 원래 예민한 편인지 최근 스트레스 때문인지 궁금해요.':f.id==='familyNote'?'예) 언니와 자주 연락하고, 부모님과는 따로 살아요. 이름은 적지 않아도 돼요.':undefined}/>:f.type==='파일'?<Attach name={k} required={f.required}/>:<input {...props} type={f.type==='날짜'?'date':'text'}/>}
 {!record&&f.required&&f.type==='동의'&&values[0]==='미동의'&&<input className="auGuard" aria-label="필수 동의 미완료" required value="" readOnly={false} onChange={()=>{}}/>}
 {!record&&f.required&&f.type==='동의'&&values[0]==='미동의'&&<p role="alert">동의하지 않으면 제출할 수 없습니다. 상담자에게 문의해 주세요.</p>}</div>
 })}</div>)}</article>})}
 {wizard&&last&&<div className="flowStep tcReview"><strong>{summary}</strong>{review.map(([q,v],i)=><div key={i}><small>{q}</small><p>{v}</p></div>)}</div>}
 {wizard&&<div className="flowNav">
 {(step>0||onBack)&&<button type="button" disabled={pending} onClick={()=>step>0?move(step-1):onBack?.()}>이전</button>}
 {last?<button key="send" type="submit" disabled={pending}>{pending?'신청 중…':'신청하기'}</button>:<button key="next" type="button" onClick={()=>move(step+1)} disabled={step===0&&(a['privacy:consent']?.[0]!=='동의'||a['privacy:sensitiveConsent']?.[0]!=='동의')}>{step===3?'희망 일정 선택하기':'다음'}　→</button>}
 </div>}</div>
}
export function Signature({name}:{name:string}){
 const ref=useRef<HTMLCanvasElement>(null),count=useRef(0)
 const [ink,set]=useState('')
 const {pending}=useFormStatus()
 const [marked,mark]=useState(false)
 const [height,resize]=useState(230)
 useEffect(()=>{if(ref.current&&!count.current)resize(Math.min(400,Math.max(230,Math.round(720*164/(ref.current.clientWidth||720)))))},[])
 return <section className="auSigning">
 <div className="auSignTop"><h3>{name} 님의 전자서명</h3>
 <button type="button" disabled={pending} onClick={()=>{ref.current!.getContext('2d')!.clearRect(0,0,720,height);count.current=0;set('');mark(false)}}><RotateCcw size={15}/>다시 쓰기</button></div>
 <div className="auInk">{!marked&&<span aria-hidden="true"><PenLine size={23}/>이곳에 서명해 주세요.</span>}
 <canvas aria-label="손가락 또는 마우스로 서명" width={720} height={height} ref={ref} onPointerDown={e=>{
 const c=e.currentTarget,b=c.getBoundingClientRect(),ctx=c.getContext('2d')!
 c.setPointerCapture(e.pointerId);ctx.beginPath();ctx.moveTo((e.clientX-b.left)*720/b.width,(e.clientY-b.top)*height/b.height)
 }} onPointerMove={e=>{const c=e.currentTarget;if(!c.hasPointerCapture(e.pointerId))return
 if(!count.current)mark(true)
 const b=c.getBoundingClientRect(),ctx=c.getContext('2d')!;ctx.lineWidth=4;ctx.lineCap='round';ctx.lineTo((e.clientX-b.left)*720/b.width,(e.clientY-b.top)*height/b.height);ctx.stroke();count.current++
 }} onLostPointerCapture={e=>{if(count.current>3)set(e.currentTarget.toDataURL());else if(count.current){e.currentTarget.getContext("2d")!.clearRect(0,0,720,height);count.current=0;mark(false)}}}/>
 </div>
 <input type="hidden" name="ink" value={ink}/>
 <label><input type="checkbox" required name="confirm"/>위 각 서류의 선택과 답변을 확인하고 한 번의 전자서명으로 제출합니다.</label>
 <button className="auSend" type="submit" disabled={!ink||pending}>{pending?'제출 중…':'서명하고 제출하기'}</button></section>
}
export function Print({auto=false}:{auto?:boolean}={}){
 useEffect(()=>{
  if(!auto)return
  let active=true
  Promise.all(Array.from(document.images).map(image=>image.decode().catch(()=>{}))).then(()=>{if(active)window.print()})
  return ()=>{active=false}
 },[auto])
 return <button className="auNoPrint" onClick={()=>window.print()}>인쇄 · PDF로 저장</button>}
