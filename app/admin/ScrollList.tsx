'use client'
import {useLayoutEffect,useRef,type ReactNode,type RefObject} from 'react'
export default function ScrollList({children,reserve=24,box}:{children:ReactNode;reserve?:number;box?:RefObject<HTMLDivElement|null>}){
 const fallback=useRef<HTMLDivElement>(null),ref=box||fallback
 useLayoutEffect(()=>{
  const el=ref.current
  if(!el)return
  function fit(){if(el)el.style.maxHeight=Math.max(145,window.innerHeight-el.getBoundingClientRect().top-reserve)+'px'}
  fit()
  const ro=new ResizeObserver(fit)
  if(el.parentElement)ro.observe(el.parentElement)
  window.addEventListener('resize',fit)
  return ()=>{ro.disconnect();window.removeEventListener('resize',fit)}
 },[ref,reserve])
 return <div ref={ref} className="officeScrolling" style={{overflowY:'auto',overscrollBehavior:'contain',scrollbarGutter:'stable',minHeight:0}}>{children}</div>
}
