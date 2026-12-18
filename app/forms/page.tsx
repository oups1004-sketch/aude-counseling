import {notFound} from 'next/navigation'
import {currentMember} from '../account/actions'
import {application,complete,packet} from './server'
import {Fields,Signature,Print} from './Fields'
import './forms.css'
export default async function Page({searchParams}:{searchParams:Promise<{id:string,member:string,office?:string,app?:string}>}){
 const {id,member,office,app}=await searchParams
 const p=await (app?application:packet)(id,member,office==='1')
 if(!p)notFound()
 const r=p.receipt
 return <main className="auForms auPage"><a className="auNoPrint" href={office==='1'?'/admin/members?member='+member+'&tab=papers':app?'/account?view=requests':'/account?view=papers'}>← 상담실</a>
 <h1>{r?'제출한 서류':'서류 작성'}</h1>
 {r?<><Fields docs={p.docs} record={r}/><article><strong>{p.titles} · {r.name} 님 · {r.ink?'전자서명 완료':'제출 완료'}</strong>
 <p>{new Date(r.at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})} KST</p>
 {r.ink&&<img width="300" alt="전자서명" src={r.ink}/>}<small>SHA-256 · {r.hash}</small></article><Print/></>:office==='1'?<><p>작성 대기 · 요청한 양식 미리보기</p><fieldset disabled><Fields docs={p.docs}/></fieldset></>:<form action={complete.bind(null,id)}>
 <Fields docs={p.docs}/>{p.docs.some(d=>d.sign)?<Signature name={(await currentMember()).name}/>:<button>제출하기</button>}</form>}</main>
}
