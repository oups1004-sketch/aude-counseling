'use client'
import {useState,useRef} from 'react'
import {plans,packageFee,singleAssessmentTests} from './prices'
import './test-catalog.css'
import './catalog-guide.css'
import {ChartNoAxesCombined,Blend,PenLine,ChevronDown} from 'lucide-react'
const reasons:Record<string,string>={
 'MMPI-2':'요즘의 정서 상태와 스트레스에 대처하는 방식을 이해하고 싶은 분',TCI:'반복되는 감정 반응과 관계 패턴이 궁금한 분',MBTI:'나에게 편한 소통과 의사결정 방식을 알고 싶은 분','NEO-PI':'일상에서 드러나는 성격의 강점과 차이를 구체적으로 알고 싶은 분',Strong:'흥미와 진로 선택을 연결해 보고 싶은 분','U&I':'공부할 때 자주 막히는 지점과 나에게 맞는 학습 방법을 찾고 싶은 분',HTP:'자신과 주변 환경을 어떻게 느끼는지 그림을 통해 이야기하고 싶은 분',KFD:'가족 안에서 느끼는 거리와 역할을 탐색하고 싶은 분',SCT:'미처 말로 정리하지 못한 생각과 관계 경험을 돌아보고 싶은 분',TAT:'이야기에 담긴 욕구와 갈등을 탐색하고 싶은 분',Rorschach:'모호한 상황을 받아들이고 감정을 다루는 방식이 궁금한 분'
}
function PackageDetail({basic}:{basic:boolean}){
 return <div className="planStory"><h4>{basic?'세 가지 관점으로 나를 이해하는 시간':'나의 고민에서 시작하는 심리검사'}</h4>
 {(basic?[['MMPI-2','정서 및 심리적 적응'],['TCI','기질과 성격'],['SCT','내면의 생각과 관계 경험']]:[['고민 작성','현재의 어려움과 알아보고 싶은 점을 신청서에 적어 주세요.'],['상담자 검토','상담자가 내용을 검토한 후 전화나 문자로 연락드립니다.'],['맞춤형 검사 구성','상담 목적에 맞는 검사를 선정하고 진행 방법을 안내합니다.']]).map(([title,line],i)=>{
 const Icon=[ChartNoAxesCombined,Blend,PenLine][i]
 return <div key={title}><i>{basic?<Icon size={21} strokeWidth={1.5}/>:('0'+(i+1))}</i><section><strong>{title}</strong> · {line}{basic&&<p>{descriptions[title]}</p>}</section></div>})}
 <aside><strong>{basic?'통합 해석상담 · 80분':'해석상담 80분 · 140,000원'}</strong><p>{basic?'세 검사 결과를 종합해 나의 성격적 특성과 현재의 어려움이 어떻게 연결되는지 함께 살펴봅니다.':'투사검사가 포함되어도 추가 비용은 없습니다.'}</p></aside></div>
}
const descriptions:Record<string,string>={'TCI': '타고난 기질과 성장하며 형성된 성격 특성을 살펴봅니다.', 'MBTI': '에너지를 얻고 정보를 받아들이며 판단하고 생활하는 선호 방식을 알아봅니다.', 'NEO-PI': '성격을 다섯 가지 주요 특성과 세부 특성으로 나누어 폭넓게 이해합니다.', 'MMPI-2': '현재의 정서 상태와 심리적 어려움, 성격적 특징을 폭넓게 이해합니다.', 'SCT': '미완성 문장을 완성하며 자신과 관계, 가족, 미래에 관한 생각을 살펴봅니다.', 'Strong': '다양한 활동과 직업에 대한 흥미를 살펴보고 진로 탐색의 방향을 찾습니다.', 'U&I': '학습 과정에서 나타나는 성격과 행동 특성, 공부 방법을 살펴봅니다.', 'TAT': '그림을 보고 만든 이야기를 통해 관계 경험과 내면의 욕구·갈등을 탐색합니다.', 'Rorschach': '잉크반점에 대한 반응을 바탕으로 사고와 정서, 현실을 경험하는 방식을 종합적으로 살펴봅니다.', 'HTP': '집·나무·사람 그림을 통해 자기상과 관계 경험, 정서적 특징을 탐색합니다.', 'KFD': '가족이 무언가를 하는 그림을 통해 가족관계에 대한 개인의 경험과 인식을 살펴봅니다.'}
const titles:Record<string,string>={'MMPI-2':'다면적 인성검사',TCI:'기질 및 성격검사',MBTI:'성격유형검사','NEO-PI':'성격 5요인 검사',Strong:'직업흥미검사','U&I':'학습유형검사',HTP:'집·나무·사람 그림검사',KFD:'동적가족화검사',SCT:'문장완성검사',TAT:'주제통각검사',Rorschach:'로르샤흐검사'}
const groups=[['MMPI-2','TCI','MBTI','NEO-PI','Strong','U&I'],['HTP','KFD','SCT','TAT','Rorschach']]
const labels=['객관적 검사','투사검사']
type Props={service?:string;test?:string;onSelect?:(service:string,test:string)=>void}
export default function TestCatalog({service,test,onSelect}:Props){
 const [view,setView]=useState(''),[tab,setTab]=useState(0)
 const dialog=useRef<HTMLDialogElement>(null)
 const current=onSelect?service:view
 const choose=(s:string,t='')=>{if(onSelect)onSelect(s,t);else setView(s)}
 return <div className={onSelect?'tc':'tc catalogGuide'}>
 {!onSelect&&<p className="guideHint">검사를 선택하면 자세한 내용을 확인할 수 있어요.</p>}
 {plans.map(p=>{
 const open=current===p.service
 return <div key={p.id}>
 <button className="tcPlan" type="button" aria-expanded={open} onClick={()=>choose(open?'':p.service)}>
 <strong>{p.title}</strong><span>해석상담 {p.id==='single'?'40분 · 60,000원~':'80분 · '+packageFee.toLocaleString('ko-KR')+'원'}</span>
 <small>{p.summary}</small>{!onSelect&&<i aria-hidden="true"><ChevronDown size={19}/></i>}</button>
 {open&&<div className="tcReveal">
 {p.id==='single'?<>
 <div className="tcTabs">{labels.map((name,i)=><button type="button" key={name} aria-pressed={tab===i} onClick={()=>setTab(i)}>{name}</button>)}</div>
 <button className="tcExplain" type="button" onClick={()=>dialog.current?.showModal()}>{labels[tab]}란?　ⓘ</button>
 <dialog ref={dialog} className="testInfo" aria-label={labels[tab]+'란?'} onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}>
 <div><strong>{labels[tab]}란?</strong>
 {tab===1?<><p>그림을 그리거나 문장을 완성하고, 그림을 보고 이야기를 만드는 등 자유로운 반응을 통해 내면을 탐색하는 검사입니다.</p><p>평소 알아차리기 어려운 무의식적 갈등과 심리적 역동을 더 깊이 이해하고 싶은 분께 추천합니다.</p></>:<><p>표준화된 문항에 응답하고, 그 결과를 일정한 기준에 따라 분석하는 검사입니다.</p><p>기질과 성격, 정서 상태나 진로 흥미를 체계적으로 이해하고 싶은 분께 추천합니다.</p></>}
 <button type="button" onClick={()=>dialog.current?.close()}>닫기</button></div></dialog>
 <div key={tab} className={onSelect?'tcGrid':'tcList'}>{groups[tab].map(n=>{
 const price=singleAssessmentTests.find(([name])=>name===n)![1]
 return onSelect?<button key={n} type="button" aria-pressed={test===n} onClick={()=>choose(p.service,n)}><strong>{n}</strong><small>{titles[n]}</small><span>{price}</span></button>:
 <details key={n}><summary><strong>{n}</strong><em>{titles[n]}</em><span>{price}</span><ChevronDown size={16}/></summary><p>{descriptions[n]}</p><p><b>이런 분께 추천합니다</b><br/>{reasons[n]}</p></details>
 })}</div>
 {onSelect&&test&&<div role="status">선택한 검사　{test} · {singleAssessmentTests.find(([n])=>n===test)?.[1]}</div>}
 {onSelect&&<button className="tcExplain" type="button" onClick={()=>choose('맞춤형 검사')}>선택이 어렵다면 개인 맞춤형 검사 보기 →</button>}
 </>:!onSelect?<PackageDetail basic={p.id==='basic'}/>:p.id==='basic'?<div className="tcList">{['MMPI-2','TCI','SCT'].map(n=><div key={n}><strong>{n}</strong>　{titles[n]}<p>{descriptions[n]}</p></div>)}</div>:
 <p>신청서에 요즘 겪는 어려움과 알아보고 싶은 점을 적어 주세요. 상담자가 내용을 검토한 뒤 전화나 문자로 연락드립니다. 투사검사가 포함되어도 추가 비용은 없습니다.</p>}
 </div>}
 </div>})}
 </div>
}
