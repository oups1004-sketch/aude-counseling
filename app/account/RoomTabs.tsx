'use client'
import {createContext,useContext,useEffect,useLayoutEffect,useRef,type ReactNode} from 'react'
import {useRouter,useSearchParams} from 'next/navigation'
import Link from 'next/link'
import {House,CalendarDays,MessageCircle,UserRound,ClipboardList} from 'lucide-react'
import {Exit} from './RoomControls'
import {kakaoChat} from '../office-contact'
import RoomCalendar from './RoomCalendar'

const tabs=[['home','홈',House],['schedule','내 일정',CalendarDays],['profile','마이페이지',UserRound]] as const
const navigation=[tabs[0],tabs[1],['requests','상담 내역',ClipboardList],tabs[2]] as const
const Active=createContext('home')
export function Panel({view,children}:{view:string;children:ReactNode}){
 return useContext(Active)===view?children:null
}
export function SharedCalendar(props:React.ComponentProps<typeof RoomCalendar>){
 const view=useContext(Active)
 if(view!=='home'&&view!=='schedule')return null
 return <RoomCalendar key={view} {...props} mini={view==='home'}/>
}
export default function RoomTabs({screen,children}:{screen:string;children:ReactNode}){
 const params=useSearchParams(),router=useRouter()
 const shared=tabs.some(([v])=>screen===v)
 const current=params.get('view')||'home'
 const active=shared&&tabs.some(([v])=>v===current)?current:screen
 const nav=useRef<HTMLElement>(null)
 useLayoutEffect(()=>{
  const bar=nav.current
  if(!bar)return
  const target=bar.querySelector<HTMLElement>('a[aria-current]')
  if(!target){bar.removeAttribute('data-marker');return}
  const align=()=>{
   bar.style.setProperty('--tab-x',target.offsetLeft+'px')
   bar.style.setProperty('--tab-y',target.offsetTop+'px')
   bar.style.setProperty('--tab-w',target.offsetWidth+'px')
   bar.style.setProperty('--tab-h',target.offsetHeight+'px')
   bar.setAttribute('data-marker','')
  }
  align()
  const size=new ResizeObserver(align)
  size.observe(bar)
  bar.querySelectorAll('a').forEach(a=>size.observe(a))
  return ()=>size.disconnect()
 },[active])
 const last=useRef(Date.now())
 useEffect(()=>{
  if(!shared&&active!=='payments'&&active!=='requests')return
  const refresh=()=>{
   if(!document.hidden&&Date.now()-last.current>30000){
    last.current=Date.now()
    router.refresh()
   }
  }
  refresh()
  const timer=setInterval(refresh,45000)
  const focus=()=>{if(active==='payments'){last.current=Date.now();router.refresh()}else refresh()}
  window.addEventListener('focus',focus)
  document.addEventListener('visibilitychange',refresh)
  return ()=>{clearInterval(timer);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',refresh)}
 },[active,shared,router])
 return <Active.Provider value={active}>
 <div className="memberDesk arDesk" data-view={active} onClickCapture={e=>{
  if(!shared||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
  const a=(e.target as Element).closest('a')
  if(!a||a.target||a.origin!==location.origin||a.pathname!=='/account')return
  const url=new URL(a.href)
  if(!tabs.some(([v])=>v===(url.searchParams.get('view')||'home'))||url.searchParams.has('apply'))return
  e.preventDefault()
  if(location.href!==a.href)window.history.pushState(null,'',a.href)
  window.scrollTo({top:0,behavior:'instant'})
 }}>
 <div className="arTop"><Link href="/account" className="arBrand">AUDE <span>Room</span></Link>
 <nav ref={nav} aria-label="나의 상담실">{navigation.map(([v,label,Icon])=><Link key={v} href={v==='home'?'/account':'/account?view='+v} prefetch={false} aria-current={active===v||v==='profile'&&['papers','payments'].includes(active)?'page':undefined}><Icon size={19}/>{label}</Link>)}</nav>
 <Exit/></div>
 {children}
 <a className="arContact" href={kakaoChat} target="_blank" rel="noopener noreferrer" aria-label="카카오톡 채널로 문의하기 (새 창)">
  <MessageCircle size={19} fill="currentColor" aria-hidden="true"/>카카오톡 문의
 </a>
 </div></Active.Provider>
}

