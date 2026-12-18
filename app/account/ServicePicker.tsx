'use client'
import './apply-flow.css'
import {Fields} from '../forms/Fields'
import {forService,type Doc} from '../forms/model'
import {useState} from 'react'
import {selection} from '../prices'
import TestCatalog from '../TestCatalog'

export default function ServicePicker({intent,forms,email}:{email?:string;intent?:string;forms?:Doc[]}){
 const [kind,setKind]=useState(intent||'')
 const [ready,setReady]=useState(false)
 const [choice,setChoice]=useState({service:'',test:''})
 const exam=kind==='assessment',service=exam?choice.service:'개인상담 · 60분'
 const selected=exam?selection(service,choice.test):null
 const docs=forms&&kind?[forService(forms.find(d=>d.key===kind)!,service),forms.find(d=>d.key==='privacy')!]:[]
 return <>
 {!intent&&<div className="tc"><div className="tcTabs">{['counseling','assessment'].map((k,i)=><button key={k} type="button" aria-pressed={kind===k} onClick={()=>{setReady(false);setKind(k)}}>{i?'심리검사':'개인상담'}</button>)}</div></div>}
 {exam?ready?<div className="tc"><strong>{selected?.label}</strong><button className="tcExplain" type="button" onClick={()=>{if(confirm('검사를 다시 선택하면 작성 중인 답변이 초기화됩니다. 변경할까요?'))setReady(false)}}>검사 변경</button></div>:<>
 <TestCatalog {...choice} onSelect={(service,test)=>setChoice({service,test})}/>
 {selected&&<button type="button" className="tcContinue" onClick={()=>{
 setReady(true)
 requestAnimationFrame(()=>document.querySelector<HTMLElement>('.applyFlow')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'}))
 }}>선택한 검사로 계속하기　→</button>}
 </>:kind&&<div className="applyIntro"><strong>60분 · 80,000원</strong><p>3회기 이상 진행 시 심리검사비가 무료입니다.</p></div>}
 {docs.length>0&&(!exam||ready&&selected)&&<>
 <input type="hidden" name="service" value={service}/>
 {exam&&choice.test&&<input type="hidden" name="test" value={choice.test}/>}
 <input type="hidden" name="versions" value={docs.map(d=>d.rev).join(',')}/>
 <Fields email={email} flow key={kind} summary={selected?.label||'개인상담 · 60분 · 80,000원'} docs={[docs[1],docs[0]]}/>
 </>}
 </>
}
