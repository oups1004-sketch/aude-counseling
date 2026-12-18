'use client'
import {useEffect,useState,useRef,type ReactNode} from 'react'
export default function CasePapers({active,loadAction}:{active:boolean;loadAction:()=>Promise<ReactNode>}){
 const [body,set]=useState<ReactNode>(null),started=useRef(false)
 const [failed,error]=useState(false)
 useEffect(()=>{
  if(!active||started.current||failed)return
  started.current=true
  loadAction().then(set).catch(()=>{started.current=false;error(true)})
 },[active,loadAction,failed])
 return failed?<button onClick={()=>error(false)}>신청서 다시 불러오기</button>:body||<p>신청서 불러오는 중…</p>
}
