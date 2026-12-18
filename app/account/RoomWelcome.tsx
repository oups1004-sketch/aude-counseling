'use client'
import dynamic from 'next/dynamic'
import {useEffect,useRef,useState} from 'react'
import {Pause,Play} from 'lucide-react'
const SilkPlayer=dynamic(()=>import('./SilkPlayer'),{ssr:false})
// Korean adaptations. Each entry retains its source for the attribution.
const authors=['노자','공자','에픽테토스','마르쿠스 아우렐리우스']
const books=['도덕경','논어','엥케이리디온','명상록 4권']
const lines=[
 '33|남을 아는 것은 지혜이고, 나를 아는 것은 밝음이다.',
 '위정|옛것을 익혀 새것을 안다면 스승이 될 수 있다.',
 '1|우리 손에 달린 일이 있고, 그렇지 않은 일이 있다.',
 '|마음속보다 더 고요한 피난처는 없다.',
 '64|천 리 길도 발밑에서 시작된다.',
 '술이|셋이 길을 가면 그중에 반드시 내 스승이 있다.',
 '5|우리를 흔드는 것은 일에 대해 우리가 내린 판단이다.',
 '|아름다운 것은 칭찬이 없어도 아름답다.',
 '8|가장 좋은 것은 물과 같다. 만물을 이롭게 하면서도 다투지 않는다.',
 '이인|덕은 외롭지 않다. 반드시 이웃이 있다.',
 '10|무슨 일을 만나든 내게 어떤 힘이 있는지 돌아보라.',
 '|하는 일마다 스스로 물어보라. 이것이 꼭 필요한가?',
 '11|그릇을 쓸 수 있는 것은 그 안이 비어 있기 때문이다.',
 '옹야|아는 사람은 좋아하는 사람만 못하고, 좋아하는 사람은 즐기는 사람만 못하다.',
 '17|내가 맡은 역할을 잘 해내는 것이 내 몫이다.',
 '|시간은 일어난 일들로 이루어진 강이다.',
 '22|굽은 것은 온전해지고, 빈 것은 채워진다.',
 '학이|멀리서 벗이 찾아오니 또한 즐겁지 않은가.',
 '29|시작하기 전에 그 일의 앞과 뒤를 헤아려 보라.',
 '|마음에 자주 휴식을 주고 스스로를 새롭게 하라.',
 '23|거센 바람도 아침 내내 불지는 않는다.',
 '위령공|잘못을 고치지 않는 것, 그것이 잘못이다.',
 '20|마음이 흔들릴 때 잠시 시간을 벌면 자신을 다스리기가 쉬워진다.',
 '|모든 것은 변화를 통해 태어난다.',
 '33|만족할 줄 아는 사람이 부유하다.',
 '위정|아는 것을 안다 하고 모르는 것을 모른다 하는 것이 앎이다.',
 '43|모든 일에는 잡을 수 있는 손잡이와 잡기 어려운 손잡이가 있다.',
 '|아무리 작은 기술이라도 네가 익힌 것을 사랑하라.',
 '63|어려운 일은 아직 쉬울 때 시작하라.',
 '옹야|내가 서고 싶다면 다른 사람도 설 수 있도록 도우라.',
 '45|이유를 알기 전에 남의 행동을 판단하지 말라.',
 '|남이 무얼 하는지 살피는 대신 내 행동을 돌아보면 얼마나 한가해지는가.',
 '78|물보다 부드럽고 약한 것이 없지만 단단한 것을 이기는 데는 물을 따를 것이 없다.',
 '자로|군자는 어울리되 무조건 같아지려 하지 않는다.',
 '13|배우고 싶다면 때로 어리석어 보이는 일도 받아들여라.',
 '|한 가지 일도 목적 없이 하지 말라.',
 '64|두 팔로 껴안을 나무도 작은 싹에서 자란다.',
 '학이|배우고 때때로 익히니 또한 기쁘지 않은가.',
 '46|삶의 원칙은 행동으로 보여 주라.',
 '|세상은 변화이며, 삶은 우리가 내리는 판단이다.',
 '67|나의 세 가지 보물은 자애와 검소함과 앞서려 하지 않는 마음이다.',
 '위령공|내가 원하지 않는 일을 남에게 시키지 말라.',
 '8|일이 일어나는 그대로 받아들이는 법을 배워라.',
 '|자신의 생각을 더 나은 쪽으로 바꿀 준비를 하라.',
 '44|그칠 줄 알면 위태롭지 않다.',
 '자한|세월이 추워진 뒤에야 소나무와 잣나무가 늦게 시드는 것을 안다.',
 '37|힘에 부치는 역할을 맡으면 잘할 수 있었던 역할까지 놓친다.',
 '|기억하는 사람도 기억되는 일도 모두 잠시 머문다.',
 '48|배움은 날마다 더하고, 도를 따르는 일은 날마다 덜어 낸다.',
 '이인|어진 이를 만나면 그와 같아지기를 생각하고, 그렇지 않은 이를 만나면 자신을 살피라.',
 '33|먼저 어떤 사람이 될지 스스로 정하라.',
 '|오늘을 살아갈 시간이 있는 동안 선한 사람이 되어라.',
 '66|강과 바다가 온갖 골짜기의 물을 받는 것은 낮은 곳에 있기 때문이다.',
 '위정|배우고 생각하지 않으면 막막하고, 생각만 하고 배우지 않으면 위태롭다.',
 '15|삶의 잔치에서 내 차례가 오면 손을 뻗어 알맞게 받아라.',
 '|마음을 이끄는 힘은 장애물마저 쓸모 있는 재료로 삼는다.',
 '81|믿을 만한 말은 화려하지 않다.',
 '술이|좋은 점은 골라 따르고, 좋지 않은 점을 보면 나를 고친다.',
 '34|눈앞의 즐거움에 끌릴 때에는 잠시 생각할 틈을 두라.',
 '|밀려오는 파도 앞에서 굳게 서 있는 바위처럼 살아라.'
]
export function thought(day:string){
 const n=Math.floor(Date.parse(day+'T00:00:00Z')/86400000)%lines.length
 const [part,text]=lines[n].split('|')
 return {text,author:authors[n%4],source:books[n%4]+(part?' '+part+(/^[0-9]+$/.test(part)?'장':'편'):'')}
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
 <div aria-hidden="true" className="arSilk"><SilkPlayer playing={visible&&!paused}/></div>
 <div className="arGreeting"><h1>{name}님, 반가워요.</h1>
 <blockquote><p>“{line.text}”</p><cite title={line.source+' · 의역'}>— {line.author} <span>· {line.source}</span></cite></blockquote></div>
 <button className="arMotion" type="button" aria-label={paused?'배경 재생':'배경 일시정지'} onClick={()=>pause(!paused)}>{paused?<Play size={13}/>:<Pause size={13}/>}</button>
 </section>
}
