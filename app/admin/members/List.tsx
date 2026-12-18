'use client'
import OfficeSegments from '../OfficeSegments'
import ScrollList from '../ScrollList'
import {PeopleSearch,usePeople,hit,matches,displayPhone} from '../PeopleSearch'
import {useState,useRef,useMemo} from 'react'
import Stats from './Stats'
import './member-panel.css'
import styles from './directory.module.css'
import Link from 'next/link'
type Item={withdrawn?:boolean;gender?:string;birth?:string;id:string;name:string;phone:string;joined:string;code:string;age:string;region:string;preview:boolean;action:React.ReactNode}
export default function List({items,tab,openAction}:{openAction:(id:string)=>Promise<React.ReactNode>;tab?:string;items:Item[]|null}){
 const {query,change,box}=usePeople('members')
 const [stats,setStats]=useState(false)
 const dialog=useRef<HTMLDialogElement>(null)
 const sequence=useRef(0)
 const [content,show]=useState<React.ReactNode>(null)
 const cache=useRef(new Map<string,{until:number;node:React.ReactNode}>())
 async function open(m:Item){
  const token=++sequence.current
  dialog.current?.showModal()
  dialog.current?.scrollTo(0,0)
  const hit=cache.current.get(m.id)
  if(hit&&hit.until>Date.now()){show(hit.node);return}
  show(<div className="mpLoading" role="status"><strong>{m.name}</strong><p>{m.code}　·　{m.age}</p><span>회원 정보 불러오는 중…</span></div>)
  try{
   const node=await openAction(m.id)
   if(token!==sequence.current)return
   cache.current.clear()
   cache.current.set(m.id,{until:Date.now()+12000,node})
   show(node)
  }catch{if(token===sequence.current)show(<button onClick={()=>open(m)}>다시 불러오기</button>)}
 }
 const rows=useMemo(()=>items?.filter(m=>matches(query,m.name,m.phone,m.code))||[],[items,query])
 return <main className={styles.directory}>
 <dialog ref={dialog} className="mpDialog" aria-label="회원 상세" onClose={()=>{sequence.current++;show(null)}} onClick={e=>{if(e.clientX<e.currentTarget.getBoundingClientRect().left)e.currentTarget.close()}}>
 <button className="mpClose" aria-label="닫기" onClick={()=>dialog.current?.close()}>×</button>{content}</dialog>
 <div className={styles.top}><h1 className={styles.title}>회원 관리 <small className="peopleCount" aria-live="polite">{(stats?items||[]:rows).filter(m=>!m.withdrawn).length}명</small></h1>{!stats&&<PeopleSearch query={query} change={change}/>}</div>
 <OfficeSegments className="viewTabs" aria-label="회원 보기">{["전체 회원","회원 통계"].map((v,i)=><button key={v} aria-pressed={stats===!!i} onClick={()=>setStats(!!i)}>{v}</button>)}</OfficeSegments>{stats?<Stats items={items||[]}/>:<section className={styles.panel} aria-label="회원 목록">
 <div className={styles.labels}><span>회원명</span><span>사례번호</span><span>성별 · 나이</span><span>거주지역</span><span>내담자</span></div>
 <ScrollList box={box}>{rows.map(m=>{
 const href='/admin/members?member='+m.id
 return <div key={m.id} className={styles.row} style={{cursor:'pointer'}} onClick={e=>{if(!(e.target as HTMLElement).closest('a,button,form'))void open(m)}}>
 <Link prefetch={false} href={href} onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();void open(m)}}}><strong><i aria-hidden="true">{m.name.slice(0,1)}</i><div>{hit(m.name,query)}{m.preview&&<small> 테스트</small>}{m.withdrawn&&<small> 탈퇴</small>}<small className="peoplePhone">{hit(displayPhone(m.phone),query)}</small></div></strong></Link>
 <span>{hit(m.code,query)} <small className="joinedOn">(가입일: {m.joined})</small></span><span>{m.age}</span><span>{m.region}</span><span className={styles.admission}>{m.action}</span></div>
 })}</ScrollList>
 {!rows.length&&<div className={styles.empty}>{!items?<a href="/admin/members">다시 불러오기</a>:query?'검색 결과 없음':'가입한 회원이 없습니다.'}</div>}
 </section>}</main>
}
