'use client'
import {PeopleSearch,usePeople,hit,matches,displayPhone} from '../PeopleSearch'
import Stats from './Stats'
import Row from './Row'
import styles from './directory.module.css'
import Link from 'next/link'
type Item={withdrawn?:boolean;gender?:string;birth?:string;id:string;name:string;phone:string;joined:string;code:string;age:string;region:string;preview:boolean;action:React.ReactNode}
export default function List({items,tab}:{tab?:string;items:Item[]|null}){
 const {query,change,box}=usePeople('members')
 const rows=items?.filter(m=>matches(query,m.name,m.phone,m.code))||[]
 return <main className={styles.directory}>
 <div className={styles.top}><h1 className={styles.title}>회원 관리 <small className="peopleCount" aria-live="polite">{rows.filter(m=>!m.withdrawn).length}명</small></h1><PeopleSearch query={query} change={change}/></div>
 <div className={styles.split}><section className={styles.panel} aria-label="회원 목록">
 <div className={styles.labels}><span>회원명</span><span>사례번호</span><span>성별 · 나이</span><span>거주지역</span><span>내담자</span></div>
 <div ref={box}>{rows.map(m=>{
 const href='/admin/members?member='+m.id
 return <Row key={m.id} href={href} style={styles.row}>
 <Link href={href}><strong><i aria-hidden="true">{m.name.slice(0,1)}</i><div>{hit(m.name,query)}{m.preview&&<small> 테스트</small>}{m.withdrawn&&<small> 탈퇴</small>}<small className="peoplePhone">{hit(displayPhone(m.phone),query)}</small></div></strong></Link>
 <span>{hit(m.code,query)} <small className="joinedOn">(가입일: {m.joined})</small></span><span>{m.age}</span><span>{m.region}</span><span className={styles.admission}>{m.action}</span></Row>
 })}</div>
 {!rows.length&&<div className={styles.empty}>{!items?<a href="/admin/members">다시 불러오기</a>:query?'검색 결과 없음':'가입한 회원이 없습니다.'}</div>}
 </section><Stats items={items||[]}/></div></main>
}
