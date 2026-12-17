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
 {m&&<Dispatch preferred={m.mode} name={m.name} docs={docs} ready={m.ready} action={send.bind(null,id)}/>}
 {packets.map(p=><div key={p.id}><a className={office?'bar':'auLine'} href={'/forms?id='+p.id+'&member='+id+(office?'&office=1':'')}><strong>{p.titles}</strong><small>{p.created_at.slice(0,10)} · {p.signed_at?'제출 완료':office?'작성 대기':'작성하기 →'}</small></a>
 {m&&<small>{p.delivery||'내 상담실 등록'}</small>}
 {m&&!p.signed_at&&<div className="bar"><Dispatch preferred={m.mode} name={m.name} docs={[]} ready={m.ready} action={send.bind(null,id)} retry={p.id}/><details><summary>요청 취소</summary><form action={cancel.bind(null,id,p.id)}><button>작성 요청 취소 확정</button></form></details></div>}</div>)}</section>
}
