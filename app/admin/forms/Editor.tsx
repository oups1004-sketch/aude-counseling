'use client'
import OfficeSegments from '../OfficeSegments'
import {FileText,PenLine,Globe,X} from 'lucide-react'
import {useState,useRef} from 'react'
import {type Doc} from '../../forms/model'
import {type Packet} from '../../forms/server'
import {Fields} from '../../forms/Fields'
export default function Editor({initial:docs,packets}:{initial:Doc[],packets:(Packet&{person:string})[]}){
 const drawer=useRef<HTMLDialogElement>(null)
 const [selected,pick]=useState<Doc>(),[filter,setFilter]=useState('전체')
 const history=packets.filter(p=>filter==='전체'||!!p.signed_at===(filter==='제출 완료'))
 return <>
 <div className="docGroups">{['신청서','동의서'].map((g,i)=>{
 const group=docs.filter(x=>i===(['assessment','counseling'].includes(x.key)?0:1))
 const Icon=[Globe,PenLine,FileText][i]
 return group.length?<section className="docShelf" style={{flexGrow:Math.min(3,group.length),flexBasis:Math.min(3,group.length)*164-14}} key={g}><h2>{g} <small>{group.length}</small></h2><div>
 {group.map(x=><button key={x.key} className="docTile" onClick={()=>{pick(x);drawer.current?.showModal()}}>
 <Icon size={21} strokeWidth={1.7}/><strong>{x.title}</strong></button>)}</div></section>:null})}</div>
 <article className="docLog"><div className="auRow"><h2>요청 내역</h2><OfficeSegments className="docSegments" aria-label="서류 상태">{['전체','작성 대기','제출 완료'].map(t=><button key={t} aria-pressed={filter===t} className={filter===t?'primary':''} onClick={()=>setFilter(t)}>{t}</button>)}</OfficeSegments></div>
 {!history.length&&<p>내역 없음</p>}{history.map(p=><a className="auLine" key={p.id} href={'/forms?id='+p.id+'&member='+p.client_id+'&office=1'}><strong>{p.person} · {p.titles}</strong><small>{new Date(p.created_at).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'})} · {p.signed_at?'제출 완료':'작성 대기'}</small></a>)}</article>
 <dialog className="docDrawer" aria-label="서류 미리보기" ref={drawer} onClose={()=>pick(undefined)} onClick={e=>{if(e.target===e.currentTarget)drawer.current?.close()}}>
 <div><div className="auRow"><strong>서류 미리보기</strong><button aria-label="닫기" onClick={()=>drawer.current?.close()}><X size={18}/></button></div>
 {selected&&<><div className="docBody"><Fields key={selected.key} docs={[selected]} preview/>{selected.sign&&<p>제출 시 전자서명 1회</p>}</div>
 <div className="auRow"><button className="primary" onClick={()=>window.print()}>인쇄 · PDF 저장</button></div></>}</div></dialog></>
}
