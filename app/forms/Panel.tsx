import {catalog,listPackets,send,cancel} from './server'
import {linked} from './model'
import Dispatch from './Dispatch'
import {recipient} from './delivery'
import './forms.css'
export default async function Panel({id,office}:{id:string,office:boolean}){
 const packets=await listPackets(id)
 const docs=office?(await catalog()).filter(d=>!linked.includes(d.key)).map(({title,key,sign})=>({title,key,sign})):[]
 const m=office?await recipient(id):null
 if(!office&&!packets.length)return null
 return <section id="papers" className={office?'':'auForms'}>{!office&&<h2>전자서류</h2>}
 {!packets.length&&<p>아직 요청한 서류가 없습니다.</p>}
 {m&&<Dispatch preferred={m.mode} name={m.name} docs={docs} ready={m.ready} action={send.bind(null,id)}/>}
 {packets.map(p=><div className="casePacket" key={p.id}><a className={office?'bar':'auLine'} href={'/forms?id='+p.id+'&member='+id+(office?'&office=1':'')}><strong>{p.titles}</strong><small>{new Date(p.created_at).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'})} 요청 · {p.signed_at?(p.titles.includes('개인심리상담')?'서명 완료':'제출 완료'):office?'작성 대기':'작성하기 →'}</small></a>
 {p.signed_at&&<small>{new Date(p.signed_at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})} · <a href={'/forms?id='+p.id+'&member='+id+(office?'&office=1':'')}>열람 및 PDF 저장 →</a></small>}
 {m&&<small>{p.delivery||'나의 상담실 등록'}</small>}
 {m&&!p.signed_at&&<div className="bar"><Dispatch preferred={m.mode} name={m.name} docs={[]} ready={m.ready} action={send.bind(null,id)} retry={p.id}/><details><summary>요청 취소</summary><form action={cancel.bind(null,id,p.id)}><button>작성 요청 취소 확정</button></form></details></div>}</div>)}</section>
}
