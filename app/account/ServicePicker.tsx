'use client'
import './apply-flow.css'
import {Fields} from '../forms/Fields'
import {forService,type Doc} from '../forms/model'
import {useState,useRef} from 'react'
import {useRouter} from 'next/navigation'
import Link from 'next/link'
import {selection} from '../prices'
import TestCatalog from '../TestCatalog'

export default function ServicePicker({intent,forms,email,region}:{region?:string;email?:string;intent?:string;forms?:Doc[]}){
 const router=useRouter()
 const touched=useRef(false)
 const [kind,setKind]=useState(intent||'')
 const [ready,setReady]=useState(false)
 const [choice,setChoice]=useState({service:'',test:''})
 const exam=kind==='assessment',service=exam?choice.service:'개인상담 · 60분'
 const selected=exam?selection(service,choice.test):null
 const docs=forms&&kind?[forService(forms.find(d=>d.key===kind)!,service),forms.find(d=>d.key==='privacy')!]:[]
 return <>
 {!intent&&<div className="tc"><div className="tcTabs">{['counseling','assessment'].map((k,i)=><button key={k} type="button" aria-pressed={kind===k} onClick={()=>{setReady(false);setKind(k)}}>{i?'심리검사':'개인상담'}</button>)}</div></div>}
 {kind&&<h1 className="arService">{exam?'심리검사':'개인상담'}{exam&&!ready?' 신청':<><span aria-hidden="true"> – </span><span>{exam?selected?.label:'60분 · 80,000원'}</span></>}</h1>}
 {exam&&!ready?<>
 <TestCatalog {...choice} onSelect={(service,test)=>setChoice({service,test})}/>
 <Link className="arChooseBack" href="/account">← 이전</Link>
 {selected&&<button type="button" className="tcContinue" onClick={()=>{
 setReady(true)
 requestAnimationFrame(()=>document.querySelector<HTMLElement>('.arService')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'}))
 }}>선택한 검사로 계속하기　→</button>}
 </>:!exam&&kind&&<div className="applyIntro" style={{display:'grid',gap:6,wordBreak:'keep-all',lineHeight:1.7}}>
 <p><strong>3회기 이상 진행 시 모든 심리검사비가 무료입니다.</strong></p>
 <p>상담은 Google Meet에서 비대면으로 진행됩니다.</p>
 <p>대면 상담을 희망하시는 분은 상담 신청 후 <Link href="/account?view=chat" target="_blank" rel="noopener" style={{textDecoration:'underline',textUnderlineOffset:4}}>[나의 상담실]의 1:1 대화</Link>나 <a href="https://pf.kakao.com/_leZDX/chat" target="_blank" rel="noreferrer" style={{textDecoration:'underline',textUnderlineOffset:4}}>카카오 채널</a>로 문의해 주시기 바랍니다.</p>
 </div>}
 {docs.length>0&&(!exam||ready&&selected)&&<>
 <input type="hidden" name="service" value={service}/>
 {exam&&choice.test&&<input type="hidden" name="test" value={choice.test}/>}
 <input type="hidden" name="versions" value={docs.map(d=>d.rev).join(',')}/>
 <div onChangeCapture={()=>{touched.current=true}}>
 <Fields region={region} onBack={()=>{
  if(touched.current&&!confirm('이전으로 돌아가면 작성한 답변이 초기화됩니다. 돌아갈까요?'))return
  touched.current=false
  if(exam){setReady(false);requestAnimationFrame(()=>document.querySelector<HTMLElement>('.arService')?.scrollIntoView({block:'start'}))}
  else router.push('/account')
 }} email={email} flow key={kind} summary={selected?.label||'개인상담 · 60분 · 80,000원'} docs={[docs[1],docs[0]]}/></div>
 </>}
 </>
}
