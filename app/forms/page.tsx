import {notFound,redirect} from 'next/navigation'
import {documentReturn} from '../account/room-links'
import {currentMember} from '../account/actions'
import {application,complete,packet} from './server'
import {Fields,Signature,Print} from './Fields'
import {ChevronLeft,Check} from 'lucide-react'
import './forms.css'
import './signing.css'
export default async function Page({searchParams}:{searchParams:Promise<{id:string,member:string,office?:string,app?:string,print?:string}>}){
 const {id,member,office,app,print}=await searchParams
 const target=documentReturn(id,member,app)
 if(office===undefined&&target&&!await currentMember())redirect('/account?mode=login&return='+encodeURIComponent(target))
 const p=await (app?application:packet)(id,member,office==='1')
 if(!p)notFound()
 const r=p.receipt
 const back=office==='1'?'/admin/forms':app?'/account?view=requests':'/account?view=papers'
 const signed=!!r?.ink
 return <main className="auForms auPage auDocument">
 <div className="auDocTitle"><a className="auNoPrint" href={back} aria-label="목록으로 돌아가기"><ChevronLeft size={21}/></a>
 <h1>{app?'제출한 신청서':signed||p.docs.some(d=>d.sign)?'동의서·전자서명':r?'제출한 서류':'서류 작성'}</h1></div>
 {r?<>{signed&&<div className="auSuccess auNoPrint">
 <Check size={26}/><h2>전자서명이 완료되었습니다.</h2><p>{p.titles}</p>
 <time dateTime={r.at}>{new Date(r.at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})} KST</time>
 <div><a href="#submitted">서류 확인하기</a><Print auto={office==="1"&&signed&&print==="1"}/></div></div>}
 <div id="submitted"><Fields docs={p.docs} record={r}/><article className="auReceipt"><strong>{r.name} 님 · {signed?'전자서명 완료':'제출 완료'}</strong>
 <p>{new Date(r.at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})} KST</p>
 {r.ink&&<img width="300" alt="전자서명" src={r.ink}/>}{office==='1'&&<small>SHA-256 · {r.hash}</small>}</article></div>{!signed&&<Print auto={office==="1"&&signed&&print==="1"}/>}</>:office==='1'?<><p>작성 대기 · 요청한 양식 미리보기</p><fieldset disabled><Fields docs={p.docs}/></fieldset></>:<form action={complete.bind(null,id)}>
 <Fields docs={p.docs}/>{p.docs.some(d=>d.sign)?<Signature name={(await currentMember()).name}/>:<button className="auSend" type="submit">제출하기</button>}</form>}</main>
}
