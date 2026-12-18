'use client'
import OfficeSegments from '../OfficeSegments'
import {officeFetch} from '../officeData'
import Link from 'next/link'
import {useEffect,useState} from 'react'
import {usePathname} from 'next/navigation'
import './queue.css'
import {listen} from '../../room/signal'
export function Count({messages=false}:{messages?:boolean}){
 const [count,set]=useState(0)
 const path=usePathname()
 useEffect(()=>{
 let active=true,seq=0
 let stop:(()=>void)|undefined
 async function update(){
 if(document.hidden)return
 const token=++seq
 try{
 const r=await officeFetch(messages?'/api/admin/threads?count=1':'/api/admin/member-applications?count=1',{cache:'no-store'})
 const v=r.ok?await r.json():0
 if(!active||token!==seq)return
 const signal=r.headers.get('X-Room-Signal')
 if(messages&&signal&&!stop&&path!=='/admin/messages')stop=listen(signal,update)
 set(Number(v)||0)
 }catch{}}
 update()
 window.addEventListener(messages?"aude:chatCount":"aude:review",update)
 const interval=setInterval(update,messages?15000:45000)
 window.addEventListener('focus',update)
 return ()=>{active=false;stop?.();window.removeEventListener(messages?"aude:chatCount":"aude:review",update);clearInterval(interval);window.removeEventListener('focus',update)}
 },[path==='/admin/messages',messages])
 return count?<b className="queueCount" aria-label={(messages?'새 메시지 ':'신규 신청 ')+count+'건'}>{count}</b>:null
}
export default function Tabs({tab='all'}:{tab?:string}){
 useEffect(()=>{window.dispatchEvent(new Event("aude:review"))},[tab])
 return <OfficeSegments className="memberTabs" aria-label="회원 구분">{[['all','전체 회원'],['new','신규 신청'],['pending','검토 중'],['hold','보류']].map(([key,title])=><Link key={key} href={'/admin/members'+(key==='all'?'':'?tab='+key)} aria-current={tab===key?'page':undefined}>{title}{key==='new'&&<Count/>}</Link>)}</OfficeSegments>
}
