'use client'
import {useEffect,useRef,useState} from 'react'
import {Pause,Play} from 'lucide-react'
// Korean adaptations. Each entry retains its source for the attribution.
const lines=[
 ['칼 로저스','진정한 사람되기','나를 있는 그대로 받아들일 때, 비로소 나는 달라질 수 있다.'],
 ['에밀리 디킨슨','희망은 깃털 달린 것','희망은 마음에 내려앉아 말없이 노래하는 작은 새다.'],
 ['세네카','마음의 평온에 관하여 17장','마음에도 휴식을 주어야 한다. 쉬고 나면 한결 힘차게 일어선다.'],
 ['라이너 마리아 릴케','젊은 시인에게 보내는 편지 4','마음속에 아직 풀리지 않은 것들을 조금 더 오래 품어 주세요.'],
 ['월트 휘트먼','나 자신의 노래 51절','내 안에는 수많은 내가 있다.'],
 ['크리스틴 네프','자기연민 연습','지금 이 순간, 나 자신에게 다정할 수 있기를.'],
 ['헨리 데이비드 소로','월든 · 맺음말','저마다 자기 귀에 들리는 음악에 맞춰 걸어가게 하자.'],
 ['마르쿠스 아우렐리우스','명상록 4권 3절','언제든 자신의 마음속으로 돌아가 쉴 수 있다.'],
 ['에밀리 디킨슨','내가 한 마음의 상처를 막을 수 있다면','한 사람의 아픔이라도 덜어 줄 수 있다면, 내 삶은 헛되지 않으리.'],
 ['칼 로저스','진정한 사람되기','좋은 삶은 하나의 과정이다. 우리가 걸어가는 방향이다.'],
 ['크리스틴 네프','자기연민 연습','이런 어려움을 겪는 사람이 나 혼자만은 아니다.'],
 ['라이너 마리아 릴케','젊은 시인에게 보내는 편지 4','지금은 질문 그 자체를 살아 보세요.'],
 ['헨리 데이비드 소로','월든 · 고독','고독만큼 좋은 벗을 나는 만나지 못했다.'],
 ['에밀리 디킨슨','영원은 지금으로 이루어져 있다','영원은 수많은 지금으로 이루어져 있다.']
]
export function thought(day:string){
 const n=Math.floor(Date.parse(day+'T00:00:00Z')/86400000)%lines.length
 const [author,source,text]=lines[n]
 return {text,author,source}
}
export default function RoomWelcome({name,today}:{name:string;today:string}){
 const [day,setDay]=useState(today),[paused,pause]=useState(true),[visible,show]=useState(false)
 const box=useRef<HTMLElement>(null)
 useEffect(()=>{
  let timer:number,inside=false
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const syncMotion=()=>pause(motion.matches)
  function sync(){
   clearTimeout(timer)
   const kst=Date.now()+32400000
   setDay(new Date(kst).toISOString().slice(0,10))
   show(inside&&!document.hidden)
   timer=window.setTimeout(sync,86400000-kst%86400000+50)
  }
  const observer=new IntersectionObserver(([entry])=>{inside=entry.isIntersecting;sync()})
  observer.observe(box.current!)
  syncMotion();sync();document.addEventListener('visibilitychange',sync);motion.addEventListener('change',syncMotion)
  return()=>{clearTimeout(timer);observer.disconnect();document.removeEventListener('visibilitychange',sync);motion.removeEventListener('change',syncMotion)}
 },[])
 const line=thought(day)
 return <section ref={box} className="arHero">
 <ReadingLight playing={visible&&!paused}/>
 <div className="arGreeting"><h1>{name}님, 반가워요.</h1>
 <blockquote><p>“{line.text}”</p><cite title={line.source+' · 의역'}>— {line.author}</cite></blockquote></div>
 <button className="arMotion" type="button" aria-label={paused?'배경 재생':'배경 일시정지'} onClick={()=>pause(!paused)}>{paused?<Play size={13}/>:<Pause size={13}/>}</button>
 </section>
}

// All coordinates follow the photograph's 480 × 320 reference frame.
// The two ends of the binding stay fixed as the upper and lower edges curl.
function ReadingLight({playing}:{playing:boolean}){
 return <div className="arReading" aria-hidden="true" data-still={!playing}>
 <svg viewBox="0 0 480 320" style={{stroke:'none'}} focusable="false">
 <defs>
 <linearGradient id="paperAude" x1="0" y1=".1" x2="1" y2=".4">
 <stop stopColor="#e4d1b8"/><stop offset=".15" stopColor="#f7efe3"/><stop offset=".58" stopColor="#fffbf2"/><stop offset="1" stopColor="#ddc6a6"/>
 </linearGradient>
 <radialGradient id="glassAude"><stop stopColor="#fffde2"/><stop offset="1" stopColor="#ffc156" stopOpacity="0"/></radialGradient>
 </defs>
 <ellipse className="arGlint" cx="148" cy="76" rx="16" ry="12" fill="url(#glassAude)"/>
 <ellipse className="arSpark" cx="110" cy="39" rx="7" ry="6" fill="url(#glassAude)"/>
 <path className="arLeaf" fill="url(#paperAude)" d="M201 119 C230 58 352 72 368 15 C330 129 242 165 237 251 Z"/>
 </svg>
 </div>
}
