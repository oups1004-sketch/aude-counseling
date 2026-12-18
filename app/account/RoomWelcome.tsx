'use client'
import {useEffect,useState} from 'react'
import {Pause,Play} from 'lucide-react'
const lines=[
 '오늘은 나에게도 다정한 말을 건네 봐요.',
 '마음을 바꾸는 것도 내가 할 수 있는 선택이에요.',
 '조금 천천히 걸으면 보이는 것들이 있어요.',
 '내가 편안했던 순간에 작은 힌트가 있어요.',
 '어제의 나에게 오늘의 내가 답장을 써 봐요.',
 '하고 싶은 말은 한 문장으로 시작해도 좋아요.',
 '용기는 때로 도움을 청하는 목소리로 찾아와요.',
 '익숙한 길에서 잠시 멈춰도 괜찮아요.',
 '내 마음에도 내 편이 한 명쯤 있으면 좋겠어요.',
 '마음에 드는 하루의 한 장면을 간직해 봐요.',
 '나를 알아가는 데는 내 속도가 있어요.',
 '오늘의 작은 선택이 내일의 나를 만듭니다.',
 '애쓴 마음도 잠시 앉아 쉴 자리가 필요해요.',
 '낯선 마음에도 이름을 붙여 보면 어떨까요?',
 '아직은 모르겠다는 말도 솔직한 대답이에요.',
 '오늘은 어떤 순간에 나다웠나요?',
 '지금의 어려움이 당신의 전부는 아닙니다.',
 '내가 바라는 하루는 어떤 표정일까요?',
 '아주 작은 변화도 알아봐 주면 힘이 생겨요.',
 '내 마음을 듣는 일에도 용기가 필요해요.',
 '한 번 더 나를 믿어 보는 하루가 되기를.',
 '다시 고를 수 있다는 걸 기억해요.',
 '내가 건넨 따뜻한 말 하나를 내게도 들려줘요.',
 '모든 마음을 오늘 다 정리할 필요는 없어요.',
 '나를 지키는 한마디가 관계의 시작이 되기도 해요.',
 '작은 안도감을 주는 것들을 곁에 두세요.',
 '어떤 이야기는 꺼내 놓는 것만으로도 달라져요.',
 '오래 품은 질문에는 시간을 더 주어도 좋아요.',
 '처음 해 보는 일 앞에서는 누구나 초보예요.',
 '당신이 걸어온 길에는 당신만 아는 용기가 있어요.',
 '오늘 나를 웃게 한 순간을 하나 찾아볼까요?'
]
const dayMs=86400000
export const thought=(day:string)=>lines[Math.floor(Date.parse(day+'T00:00:00Z')/dayMs)%lines.length]
export default function RoomWelcome({name,today}:{name:string;today:string}){
 const [day,setDay]=useState(today),[paused,pause]=useState<boolean|null>(null)
 useEffect(()=>{
  let timer:number
  function sync(){
   clearTimeout(timer)
   const kst=Date.now()+32400000
   setDay(new Date(kst).toISOString().slice(0,10))
   timer=window.setTimeout(sync,dayMs-kst%dayMs+50)
  }
  sync();document.addEventListener('visibilitychange',sync)
  return()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',sync)}
 },[])
 return <section className="arHero" data-motion={paused===null?'auto':paused?'off':'on'}>
 <svg aria-hidden="true" viewBox="0 0 900 300" preserveAspectRatio="none" className="arSky">
 <defs>
 <linearGradient id="auSky" x2="0.85" y2="0.45"><stop stopColor="#faf8f1"/><stop offset=".6" stopColor="#f8efdc"/><stop offset="1" stopColor="#f0d5b8"/></linearGradient>
 <linearGradient id="auMist"><stop stopColor="#faf8f1"/><stop offset=".6" stopColor="#faf8f1" stopOpacity="0"/></linearGradient>
 <linearGradient id="auHill" x2=".9" y2=".2"><stop stopColor="#e8e7d1"/><stop offset="1" stopColor="#748f86"/></linearGradient>
 <radialGradient id="auGlow"><stop stopColor="#fffbea"/><stop offset="1" stopColor="#fff8de" stopOpacity="0"/></radialGradient>
 <linearGradient id="auSun" x2="0" y2="1"><stop stopColor="#ec9b6c"/><stop offset="1" stopColor="#ffe0a7"/></linearGradient>
 </defs>
 <path fill="url(#auSky)" d="M0 0H900V300H0Z"/>
 <g className="arSun"><circle cx="709" cy="140" r="156" fill="url(#auGlow)"/><ellipse className="arDisc" cx="709" cy="140" rx="57" ry="57" fill="url(#auSun)"/></g>
 <g className="arCloud"><path d="M410 165Q490 70 586 107T815 65T1000 38" fill="none" stroke="#fff" strokeOpacity=".34" strokeWidth="1.5"/>
 <path fill="#fff" opacity=".28" d="M300 218Q470 85 605 109T980 25V68Q875 58 756 109T300 218"/></g>
 <path fill="#c6cbbb" opacity=".64" d="M280 253Q438 227 538 173T724 161Q820 183 930 98V320H280Z"/>
 <g className="arFar"><path fill="url(#auHill)" d="M-50 285Q260 291 461 209C644 133 672 254 828 163Q920 108 1010 125V330H-50Z"/>
 <path fill="#faf3de" d="M-50 256C180 246 285 324 514 236S790 227 990 180V320H-50Z"/></g>
 <g className="arNear"><path fill="url(#auHill)" d="M-60 292C332 250 391 335 596 239S820 243 990 135V335H-60Z"/>
 <path fill="#416861" d="M120 330Q437 248 627 264T990 168V330Z"/>
 {Array.from({length:9},(_,i)=><path key={i} d={`M120 ${329+i*4} Q437 ${247+i*6} 627 ${263+i*4} T990 ${167+i*10}`} stroke="#fff1cd" strokeOpacity={i?'.19':'.84'} fill="none"/>)}</g>
 <path fill="url(#auMist)" d="M0 0H900V300H0Z"/>
 <g className="arBirds" fill="#465f59">{[[582,82,1],[620,60,.65],[647,79,.47]].map(([x,y,s])=><g key={x} transform={`translate(${x},${y}) scale(${s})`}><path className="arWing" d="M-21 -7Q-8 -7 0 1Q8 -12 23 -12Q10 -10 0 6Q-8 -4 -21 -7"/></g>)}</g>
 </svg>
 <div className="arGreeting"><h1>{name}님, 반가워요.</h1><div><small>오늘의 한마디</small><p key={day}>{thought(day)}</p></div></div>
 <button className="arMotion" type="button" aria-label="배경 애니메이션 재생 또는 정지" onClick={()=>pause(!(paused??matchMedia('(prefers-reduced-motion: reduce)').matches))}><Pause size={13}/><Play size={13}/></button>
 </section>
}
