'use client'
import Attachment from '../../Attachment'
import Paper,{combine} from './Paper'
import {FileText,PenLine,Globe,X} from 'lucide-react'
import {useState,useRef,useEffect} from 'react'
import {type Doc,type Field,linked,kinds,options,validate} from '../../forms/model'
import {saveTemplate as publish} from './actions'
import {type Packet} from '../../forms/server'
import {Fields,upload} from '../../forms/Fields'
const uid=()=>crypto.randomUUID()
export default function Editor({initial,packets}:{initial:Doc[],packets:Packet[]}){
 const [docs,list]=useState(initial),[d,edit]=useState<Doc>(),[view,tab]=useState('서류 양식'),[msg,tell]=useState(''),[busy,wait]=useState(false)
 const draft='aude-form-draft'
 const [stored,hasDraft]=useState(false)
 useEffect(()=>{try{hasDraft(!!localStorage.getItem(draft))}catch{}},[d])
 function start(doc:Doc){edit(combine(doc));tab('편집');tell('')}
 async function save(doc:Doc){
 try{wait(true);doc={...doc,fields:doc.fields.filter(f=>f.type!=="안내문"||f.label.trim())};validate(doc);const result=await publish(doc)
 list(doc.hidden?docs.filter(x=>x.key!==doc.key):[...docs.filter(x=>x.key!==doc.key),result])
 localStorage.removeItem(draft);edit(undefined);tab('서류 양식');tell(doc.hidden?'삭제했습니다.':'게시했습니다.')}
 catch(e){tell(e instanceof Error&&!e.message.includes('Server Components')?e.message:'저장 실패 · 새로고침 후 버전을 확인해 주세요.')}finally{wait(false)}
 }
 const status=<p role="status">{msg}</p>
 const drawer=useRef<HTMLDialogElement>(null)
 const [selected,pick]=useState<Doc>(),[filter,setFilter]=useState('전체')
 const history=packets.filter(p=>filter==='전체'||!!p.signed_at===(filter==='제출 완료'))
 if(!d)return <>
 <div className="auRow shelfTools">{stored&&<button onClick={()=>{const s=localStorage.getItem(draft);if(s)start(JSON.parse(s));else tell('이 브라우저에 임시저장한 양식이 없습니다.')}}>임시저장 불러오기</button>}
 <button className="primary" onClick={()=>start({key:uid(),rev:0,title:'',fields:[{id:uid(),type:'안내문',label:''}],sign:false})}>＋ 새 서류</button></div>{status}
 <div className="docGroups">{['신청서','동의서·서약서','기타 서류'].map((g,i)=>{
 const group=docs.filter(x=>i===(linked.includes(x.key)?0:x.sign?1:2))
 const Icon=[Globe,PenLine,FileText][i]
 return group.length?<section className="docShelf" style={{flexGrow:Math.min(3,group.length),flexBasis:Math.min(3,group.length)*164-14}} key={g}><h2>{g} <small>{group.length}</small></h2><div>
 {group.map(x=><button key={x.key} className="docTile" onClick={()=>{pick(x);drawer.current?.showModal()}}>
 <Icon size={21} strokeWidth={1.7}/><strong>{x.title}</strong></button>)}</div></section>:null})}</div>
 <article className="docLog"><div className="auRow"><h2>요청 내역</h2>{['전체','작성 대기','제출 완료'].map(t=><button key={t} aria-pressed={filter===t} className={filter===t?'primary':''} onClick={()=>setFilter(t)}>{t}</button>)}</div>
 {!history.length&&<p>내역 없음</p>}{history.map(p=><a className="auLine" key={p.id} href={'/admin/members?member='+p.client_id+'&tab=papers#papers'}>{p.titles}<small>{new Date(p.created_at).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'})} · {p.signed_at?'제출 완료':'작성 대기'}</small></a>)}</article>
 <dialog className="docDrawer" aria-label="서류 미리보기" ref={drawer} onClose={()=>pick(undefined)} onClick={e=>{if(e.target===e.currentTarget)drawer.current?.close()}}>
 <div><div className="auRow"><strong>서류 미리보기</strong><button aria-label="닫기" onClick={()=>drawer.current?.close()}><X size={18}/></button></div>
 {selected&&<><div className="docBody"><Fields key={selected.key} docs={[selected]}/>{selected.sign&&<p>제출 시 전자서명 1회</p>}</div>
 <div className="auRow">{!linked.includes(selected.key)&&<button disabled={busy} onClick={()=>{if(confirm('양식만 삭제할까요? 이미 요청한 서류는 유지됩니다.')){drawer.current?.close();save({...selected,hidden:true})}}}>삭제</button>}
 <button onClick={()=>start({...selected,key:uid(),rev:0,title:selected.title+' 사본'})}>복제</button><button className="primary" onClick={()=>start(selected)}>편집하기</button></div></>}</div></dialog></>
 const locked=linked.includes(d.key)
 function patch(v:Partial<Doc>){edit({...d!,...v})}
 function move(from:number,to:number){const a=d!.fields.slice();if(from<0||from>=a.length||to<0||to>=a.length)return; a.splice(to,0,...a.splice(from,1));patch({fields:a})}
 return <><div className="auRow"><button onClick={()=>{if(confirm("편집을 끝내고 목록으로 돌아갈까요? 저장하지 않은 변경은 사라집니다.")){edit(undefined);tab('서류 양식')}}}>← 목록</button>
 {['편집','PC 미리보기','모바일 미리보기','인쇄 미리보기'].map(t=><button key={t} className={view===t?'primary':''} onClick={()=>tab(t)}>{t}</button>)}</div>
 {view!=='편집'?<div style={{maxWidth:view.startsWith('모바일')?375:'100%',margin:'auto'}}>{view==="인쇄 미리보기"&&<button className="auNoPrint" onClick={()=>window.print()}>인쇄 · PDF 저장</button>}<Fields docs={[d]}/>{d.sign&&<p>제출 시 전자서명 1회</p>}</div>:<>
 <div data-office-dirty="true" className="paperOptions">{locked?<small>홈페이지 연결</small>:<label><input type="checkbox" checked={d.sign} onChange={e=>patch({sign:e.target.checked})}/> 전자서명 요청</label>}</div>
 <Paper doc={d} patch={patch} settings={(f,i)=>{
 const fixed=locked&&['time','consent','sensitiveConsent'].includes(f.id)
 const update=(v:Partial<Field>)=>patch({fields:d.fields.map(x=>x===f?{...f,...v}:x)})
 const prior=d.fields.slice(0,i).filter(x=>x.type==='동의'||x.type.includes('선택'))
 const parent=prior.find(x=>x.id===f.when)
 return <article key={f.id} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const n=e.dataTransfer.getData('text/aude');if(n)move(Number(n),i)}}>
 <div className="auRow"><span draggable onDragStart={e=>e.dataTransfer.setData('text/aude',String(i))}>⠿ 이동</span>
 <select aria-label="문항 유형" disabled={fixed} value={f.type} onChange={e=>update({type:e.target.value,rich:undefined,image:undefined,choices:undefined,required:false})}>{kinds.map(t=><option key={t}>{t}</option>)}</select>
 <button onClick={()=>move(i,i-1)}>↑</button><button onClick={()=>move(i,i+1)}>↓</button>
 {!fixed&&<button onClick={()=>patch({fields:d.fields.filter(x=>x!==f)})}>삭제</button>}</div>
 {!['안내문','제목'].includes(f.type)&& <textarea aria-label="문항 내용" placeholder="질문이나 안내 내용을 입력하세요" rows={f.type==='안내문'?5:2} value={f.label} onChange={e=>update({label:e.target.value})}/>}
 {f.type.includes('선택')&&<input placeholder="보기 1|보기 2|보기 3" value={f.choices||''} onChange={e=>update({choices:e.target.value})}/>}
 {f.type==='이미지'&&<><Attachment caption="이미지 첨부" accept=".png,.jpg,.jpeg" onChange={e=>upload(e.target.files?.[0],image=>update({image}),true)}/><small>180KB 이하 · 설명을 문항 내용에 입력하세요.</small>{f.image&&<img src={f.image} alt={f.label}/>}</>}
 <div className="auRow">{!['제목','안내문','이미지'].includes(f.type)&&<label><input type="checkbox" disabled={fixed} checked={!!f.required} onChange={e=>update({required:e.target.checked})}/> 필수</label>}
 {f.type.endsWith('형')&&<label>글자 수<input type="number" min={1} max={10000} value={f.max??2000} onChange={e=>update({max:Number(e.target.value)})}/></label>}
 <label><input type="checkbox" checked={!!f.bold} onChange={e=>update({bold:e.target.checked})}/> 굵게</label><label><input type="checkbox" checked={!!f.underline} onChange={e=>update({underline:e.target.checked})}/> 밑줄</label>
 {!locked&&<label><input type="checkbox" checked={!!f.video} onChange={e=>update({video:e.target.checked})}/> 화상 전용</label>}</div>
 {!fixed&&prior.length>0&&<div className="auRow"><select aria-label="표시 조건" value={f.when||''} onChange={e=>update({when:e.target.value,equals:''})}><option value="">항상 표시</option>{prior.map(x=><option key={x.id} value={x.id}>{x.label.slice(0,30)}</option>)}</select>
 {parent&&<select aria-label="조건 응답" value={f.equals||''} onChange={e=>update({equals:e.target.value})}><option value="">응답 선택</option>{options(parent).map(x=><option key={x}>{x}</option>)}</select>}</div>}</article>
 }}/> </>}
 {status}<footer className="auRow"><button onClick={()=>{localStorage.setItem(draft,JSON.stringify(d));tell('이 브라우저에 임시저장했습니다.')}}>임시저장</button><button className="primary" disabled={busy} onClick={()=>save(d)}>게시하기</button></footer></>
}
