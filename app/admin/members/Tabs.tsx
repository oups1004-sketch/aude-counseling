'use client'
import OfficeSegments from '../OfficeSegments'
import {officeFetch} from '../officeData'
import Link from 'next/link'
import {useEffect,useState} from 'react'
import './queue.css'
export function Count(){
 const [count,set]=useState(0)
 useEffect(()=>{
 let active=true,seq=0
 async function update(){
 if(document.hidden)return
 const token=++seq
 try{
 const r=await officeFetch('/api/admin/member-applications?count=1',{cache:'no-store'})
 const v=r.ok?await r.json():0
 if(!active||token!==seq)return
 set(Number(v)||0)
 }catch{}}
 update()
 window.addEventListener("aude:review",update)
 const interval=setInterval(update,45000)
 window.addEventListener('focus',update)
 return ()=>{active=false;window.removeEventListener("aude:review",update);clearInterval(interval);window.removeEventListener('focus',update)}
 },[])
 return count?<b className="queueCount" aria-label={'신규 신청 '+count+'건'}>{count}</b>:null
}
export default function Tabs({tab='all'}:{tab?:string}){
 useEffect(()=>{window.dispatchEvent(new Event("aude:review"))},[tab])
 return <OfficeSegments className="memberTabs" aria-label="회원 구분">{[['all','전체 회원'],['new','신규 신청'],['pending','검토 중'],['hold','보류']].map(([key,title])=><Link key={key} href={'/admin/members'+(key==='all'?'':'?tab='+key)} aria-current={tab===key?'page':undefined}>{title}{key==='new'&&<Count/>}</Link>)}</OfficeSegments>
}
