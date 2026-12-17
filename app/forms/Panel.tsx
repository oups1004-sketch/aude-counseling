import {catalog,listPackets,send} from './server'
import {linked} from './model'
import './forms.css'
export default async function Panel({id,office}:{id:string,office:boolean}){
 const packets=await listPackets(id)
 const docs=office?(await catalog()).filter(d=>!linked.includes(d.key)):[]
 if(!office&&!packets.length)return null
 return <section id="papers" className="auForms"><h2>전자서류</h2>
 {office&&<details><summary>서류 요청</summary><form action={send.bind(null,id)}>
 {docs.map(d=><label key={d.key}><input type="checkbox" name="forms" value={d.key}/> {d.title}{d.sign?' · 서명':''}</label>)}
 <label><input type="checkbox" defaultChecked name="video"/> 화상상담 항목 포함</label>
 <button>내 상담실로 요청</button><a href="/admin/forms">양식 관리</a></form></details>}
 {packets.map(p=><a className="auLine" key={p.id} href={'/forms?id='+p.id+'&member='+id+(office?'&office=1':'')}><span>{p.titles}</span><small>{p.created_at.slice(0,10)} · {p.signed_at?'제출 완료':office?'작성 대기':'작성하기 →'}</small></a>)}</section>
}
