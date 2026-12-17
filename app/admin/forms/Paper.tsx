'use client'
import {useRef,useState} from 'react'
import {capture,prose,type Part} from '../../forms/Prose'
import {type Field,type Doc,kinds} from '../../forms/model'
const text=(f:Field)=>['안내문','제목'].includes(f.type)
function initial(f:Field):Part[]{
 return f.rich||[{tag:f.type==='제목'?'h3':'div',children:f.bold?[{tag:'b',children:[f.label]}]:f.underline?[{tag:'u',children:[f.label]}]:[f.label]}]
}
export function combine(doc:Doc){
 const fields:Field[]=[]
 for(const f of doc.fields){
 const last=fields.at(-1)
 if(text(f)&&last&&last.label.length+f.label.length<9999&&text(last)&&!last.when&&!f.when&&!last.video&&!f.video){
 fields[fields.length-1]={...last,type:'안내문',label:last.label+'\n'+f.label,rich:[...initial(last),...initial(f)]}
 }else fields.push(f)
 }
 return {...doc,fields}
}
function Body({f,update,focus}:{f:Field,update:(v:Partial<Field>)=>void,focus:(el:HTMLDivElement)=>void}){
 const [children]=useState(()=>prose(initial(f)))
 return <div className="paperBody" role="textbox" aria-multiline aria-label="문서 본문" contentEditable suppressContentEditableWarning onFocus={e=>focus(e.currentTarget)}
 onPaste={e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))}}
 onDrop={e=>e.preventDefault()} onInput={e=>update({rich:capture(e.currentTarget),label:e.currentTarget.innerText})}>{children}</div>
}
export default function Paper({doc,patch,settings}:{doc:Doc,patch:(v:Partial<Doc>)=>void,settings:(f:Field,i:number)=>React.ReactNode}){
 const active=useRef<HTMLDivElement|null>(null)
 const [selected,select]=useState('')
 const [extra,more]=useState(false)
 function command(cmd:string,v=''){
 if(!active.current?.isConnected)active.current=document.querySelector('.paperBody')
 if(!active.current){alert('먼저 본문을 삽입해 주세요.');return}
 active.current.focus()
 document.execCommand(cmd,false,v)
 }
 function insert(type:string){
 const id=crypto.randomUUID(),fields=doc.fields.slice()
 const i=fields.findIndex(f=>f.id===selected)
 fields.splice(i<0?fields.length:i+1,0,{id,type,label:type==='안내문'?'':type==='제목'?'제목':'새 문항'})
 patch({fields});select(id)
 requestAnimationFrame(()=>document.getElementById(id)?.querySelector<HTMLElement>('.paperBody,textarea')?.focus())
 }
 return <div className="paperShell"><div className="paperTools">
 {([['제목','formatBlock','h3'],['본문','formatBlock','div'],['B','bold'],['I','italic'],['U','underline'],['• 목록','insertUnorderedList'],['1. 목록','insertOrderedList'],['가운데','justifyCenter'],['왼쪽','justifyLeft'],['↶','undo'],['↷','redo']] as string[][]).map(([label,cmd,v])=><button key={cmd+v} onMouseDown={e=>e.preventDefault()} onClick={()=>command(cmd,v)}>{label}</button>)}
 <button onMouseDown={e=>e.preventDefault()} onClick={()=>more(!extra)}>···</button>
 <select aria-label="항목 삽입" value="" onChange={e=>insert(e.target.value)}><option value="" disabled>＋ 삽입</option>{kinds.map(t=><option key={t}>{t}</option>)}</select>
 {extra&&<div className="auRow">{['#172235','#2465df','#a73c35'].map(c=><button key={c} style={{color:c}} onMouseDown={e=>e.preventDefault()} onClick={()=>command('foreColor',c)}>가</button>)}
 {['2','3','4','5'].map((n,i)=><button key={n} onMouseDown={e=>e.preventDefault()} onClick={()=>command('fontSize',n)}>{['작게','기본','크게','매우 크게'][i]}</button>)}
 <button onMouseDown={e=>e.preventDefault()} onClick={()=>command('insertHorizontalRule')}>구분선</button>
 <button onMouseDown={e=>e.preventDefault()} onClick={()=>{const url=prompt('https:// 링크 주소');if(url?.startsWith('https://'))command('createLink',url)}}>링크</button>
 <button onMouseDown={e=>e.preventDefault()} onClick={()=>command('insertHTML','<table><tbody><tr><td>항목</td><td>내용</td></tr><tr><td>항목</td><td>내용</td></tr></tbody></table><div><br></div>')}>표</button></div>}
 </div>
 <div className="paperSheet"><input className="paperTitle" placeholder="서류 제목" aria-label="서류 제목" value={doc.title} onChange={e=>patch({title:e.target.value})}/>
 {doc.fields.map((f,i)=><div id={f.id} key={f.id} className="paperPart" onFocus={()=>select(f.id)} onClick={e=>{if(!(e.target as HTMLElement).closest('summary'))select(f.id)}}>
 {text(f)?<><Body f={f} focus={e=>active.current=e} update={v=>patch({fields:doc.fields.map(x=>x.id===f.id?{...x,...v}:x)})}/>
 <details><summary>{f.video?'화상 전용 · ':''}문단 설정</summary>{settings(f,i)}</details></>:<details open={selected===f.id} onToggle={e=>{if(e.currentTarget.open)select(f.id);else select(old=>old===f.id?'':old)}}><summary><small>{f.type}{f.required?' · 필수':''}</small>　{f.label||'질문 입력'}</summary>{settings(f,i)}</details>}</div>)}
 <button onClick={()=>insert('안내문')}>＋ 본문</button> <button onClick={()=>insert('단답형')}>＋ 질문</button>
 </div></div>
}
