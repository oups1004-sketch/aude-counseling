import {closeness,fieldKey,visible,type Doc,type Answers} from '../forms/model'
import './intake-summary.css'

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
 const groups=Array.from(sections).sort(([a],[b])=>Number(a==='결과지 수신')-Number(b==='결과지 수신'))
 return <div className="auIntake">
 {person&&<div style={{fontSize:14,lineHeight:1.75,color:"#4a607b"}}>{person}</div>}
 <div className="aiPlan"><small>신청 항목</small><strong>{label}</strong></div>
 {groups.map(([name,rows])=><div key={name} className="aiSection">
 <h4>{name}</h4>
 <dl>{rows.map(({id,label,values,file})=><div key={id}><dt>{label}</dt>
 <dd>{!values.length?<span className="qEmpty">미작성</span>:file?(/^data:(application\/pdf|image\/(jpeg|png));base64,/.test(values[0])?<a download="첨부파일" href={values[0]}>첨부파일 저장</a>:'첨부파일 있음'):
 id==='familyMembers'?<table><thead><tr><th>관계</th><th>친밀도</th></tr></thead><tbody>{values.map((line,i)=>{
 const k=line.lastIndexOf(' · ')
 return <tr key={i}><td>{k<0?line:line.slice(0,k)}</td><td>{k<0?'—':<><span aria-hidden="true" style={{color:'#3773c8',letterSpacing:2,fontSize:11}}>{closeness.map((level,n)=>n<=closeness.indexOf(line.slice(k+3))?'●':'○').join('')}</span> {line.slice(k+3)}</>}</td></tr>
 })}</tbody></table>:values.join(', ')}</dd></div>)}</dl>
 </div>)}
 </div>
}
