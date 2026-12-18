'use client'
import {createContext,useContext,useEffect,useLayoutEffect,useRef,type ReactNode} from 'react'
import {useRouter,useSearchParams} from 'next/navigation'
import Link from 'next/link'
import {House,CalendarDays,MessagesSquare,UserRound} from 'lucide-react'
import {Exit} from './RoomControls'
import RoomCalendar from './RoomCalendar'

const tabs=[['home','홈',House],['schedule','내 일정',CalendarDays],['chat','1:1 대화',MessagesSquare],['profile','마이페이지',UserRound]] as const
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
  if(!shared)return
  const refresh=()=>{
   if(!document.hidden&&Date.now()-last.current>30000){
    last.current=Date.now()
    router.refresh()
   }
  }
  refresh()
  document.addEventListener('visibilitychange',refresh)
  return ()=>document.removeEventListener('visibilitychange',refresh)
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
 <nav ref={nav} aria-label="내 상담실">{tabs.map(([v,label,Icon])=><Link key={v} href={v==='home'?'/account':'/account?view='+v} prefetch={false} aria-current={active===v||v==='profile'&&['requests','papers','payments'].includes(active)?'page':undefined}><Icon size={19}/>{label}</Link>)}</nav>
 <Exit/></div>
 {children}
 </div></Active.Provider>
}
