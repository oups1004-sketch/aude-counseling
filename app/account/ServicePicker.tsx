"use client";
import './apply-flow.css'
import {Fields} from "../forms/Fields";
import type {Doc} from "../forms/model";
import {useState,useRef,useEffect} from "react";
import {singleAssessmentTests} from "../prices";

export default function ServicePicker({intent,forms,email}:{email?:string;intent?:string,forms?:Doc[]}) {
  const [service,setService]=useState(intent==="assessment"?"단일 심리검사":"개인상담 · 60분");
  const start=useRef<HTMLDivElement>(null)
  useEffect(()=>{if(intent)start.current?.closest("details")?.scrollIntoView({block:"start"})},[intent])
  const key=service==="개인상담 · 60분"?"counseling":"assessment";
  const docs=forms?[forms.find(d=>d.key===key)!,forms.find(d=>d.key==="privacy")!]:[];
  return <>
    <div ref={start} className="applyChoice" role="group" aria-label="신청 항목">
    {['개인상담 · 60분','단일 심리검사','심리검사 패키지','맞춤형 검사'].map((v,i)=><button key={v} type="button" aria-pressed={v===service} onClick={()=>setService(v)}>{['개인상담','단일 검사','검사 패키지','맞춤형 검사'][i]}</button>)}</div>
    <input type="hidden" name="service" value={service}/>
    <div className="applyIntro">
    {service==="개인상담 · 60분" && <div>
      <strong>60분 · 80,000원</strong>
      <p>3회기 이상 진행 시 심리검사비가 무료입니다.</p>
    </div>}
    {service==="단일 심리검사" && <label>검사 선택 · 해석상담 40분 포함
      <select name="test" defaultValue="" required>
        <option disabled value="">검사를 선택해 주세요</option><option value="상담자와 상의 후 결정">상담자와 상의 후 결정</option>
        {singleAssessmentTests.map(([name,price])=><option key={name}>{name} · {price}</option>)}
      </select>
    </label>}
    {service==="심리검사 패키지" && <p>기본 성격검사 · 140,000원<br/>MMPI-2 + TCI + SCT · 해석상담 80분</p>}
    {service==="맞춤형 검사" && <p>검사 구성과 비용은 진행 전에 안내드립니다.</p>}
    </div>
    {forms&&<><input type="hidden" name="versions" value={docs.map(d=>d.rev).join(',')}/><Fields email={email} flow key={key} docs={[docs[1],docs[0]]}/></>}
  </>;
}

