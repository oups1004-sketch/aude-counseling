import {closeness,fieldKey,visible,type Doc,type Answers} from '../forms/model'
import './intake-summary.css'

function Meter({score,max}:{score:number;max:number}){
 return <div role="img" aria-label={max+'점 중 '+score+'점'} style={{display:'flex',alignItems:'center',gap:10,maxWidth:360}}>
 <div style={{display:'flex',flex:1,gap:3}}>{Array.from({length:max},(_,i)=><span key={i} style={{flex:1,height:7,borderRadius:5,background:i<score?'#3873c3':'#e1e8f1'}}/>)}</div>
 <strong style={{fontSize:14,fontVariantNumeric:'tabular-nums',color:'#285797',whiteSpace:'nowrap'}}>{score}/{max}</strong></div>
}

export default function IntakeSummary({docs,answers,label,person}:{person?:string;docs:Doc[];answers:Answers;label:string}){
 const sections=new Map<string,{id:string;label:string;values:string[];file:boolean}[]>()
 for(const d of docs){
  if(!['assessment','counseling'].includes(d.key))continue
  let group='신청 내용'
  for(const f of visible(d,answers)){
   if(f.type==='제목'){group=f.label.replace(/^\d+\s*/,'');continue}
   if(['안내문','이미지','동의'].includes(f.type))continue
   const values=answers[fieldKey(d,f)]?.filter(v=>v.trim())
   
   const section=f.id==='deliveryEmail'?'결과지 수신':group
   if(!sections.has(section))sections.set(section,[])
   sections.get(section)!.push({id:f.id,label:f.label,values:values||[],file:f.type==='파일'})
  }
 }
 const rows=Array.from(sections.values()).flat()
 const missing=[]
 if(!rows.some(r=>r.id==='familyMembers'))missing.push({id:'familyMembers',label:'가족 구성원과 친밀도',values:[],file:false})
 if(!rows.some(r=>r.id==='level'))missing.push({id:'level',label:'요즘 느끼는 어려움의 정도',values:[docs.some(d=>d.key==='counseling'&&d.fields.some(f=>f.id==='level'))?'동의 기록 미확인 · 비공개':docs.some(d=>d.key==='assessment')?'해당 없음':'—'],file:false})
 if(missing.length)sections.set('가족 및 현재 상태',missing)
 const groups=Array.from(sections).sort(([a],[b])=>Number(a==='결과지 수신')-Number(b==='결과지 수신'))
 return <div className="auIntake">
 {person&&<div style={{fontSize:14,lineHeight:1.75,color:"#4a607b"}}>{person}</div>}
 <div className="aiPlan"><small>신청 항목</small><strong>{label}</strong></div>
 {groups.map(([name,rows])=><div key={name} className="aiSection">
 <h4>{name}</h4>
 <dl>{rows.map(({id,label,values,file})=><div key={id}><dt>{label}</dt>
 <dd>{!values.length?<span className="qEmpty">{id==='level'||id==='familyMembers'?'—':'미입력'}</span>:file?(/^data:(application\/pdf|image\/(jpeg|png));base64,/.test(values[0])?<a download="첨부파일" href={values[0]}>첨부파일 저장</a>:'첨부파일 있음'):
 id==='level'&&/^(10|[0-9])$/.test(values[0])?<Meter score={Number(values[0])} max={10}/>:
 id==='familyMembers'&&values[0]==='답변하지 않을래요'?'답변 유보':
 id==='familyMembers'?<table><thead><tr><th>관계</th><th>친밀도</th></tr></thead><tbody>{values.map((line,i)=>{
 const k=line.lastIndexOf(' · ')
 const raw=k<0?'':line.slice(k+3).trim()
 const score=/^[1-5]$/.test(raw)?Number(raw):closeness.indexOf(raw)+1
 return <tr key={i}><td>{k<0?line:line.slice(0,k)}</td><td>{score?<Meter score={score} max={5}/>:raw||'—'}</td></tr>
 })}</tbody></table>:values.join(', ')}</dd></div>)}</dl>
 </div>)}
 </div>
}
