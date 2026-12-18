'use client'

import {useLayoutEffect,useRef,type ComponentPropsWithoutRef} from 'react'

export default function OfficeSegments({className='',children,...props}:ComponentPropsWithoutRef<'nav'>){
  const ref=useRef<HTMLElement>(null)
  useLayoutEffect(()=>{
    const bar=ref.current!
    let previous:HTMLElement|null=null
    let lastWidth=0
    function align(){
      const current=bar.querySelector<HTMLElement>(':scope > :is([aria-current="page"],[aria-pressed="true"],[aria-selected="true"])')
      if(!current||!current.offsetWidth){bar.removeAttribute('data-ready');return}
      const {offsetLeft:x,offsetTop:y,offsetWidth:w,offsetHeight:h}=current
      bar.style.setProperty('--seg-x',x+'px')
      bar.style.setProperty('--seg-y',y+'px')
      bar.style.setProperty('--seg-width',w+'px')
      bar.style.setProperty('--seg-height',h+'px')
      bar.setAttribute('data-ready','')
      if(previous!==current||bar.clientWidth!==lastWidth){
        if(x<bar.scrollLeft+3)bar.scrollLeft=x-4
        else if(x+w>bar.scrollLeft+bar.clientWidth-3)bar.scrollLeft=x+w-bar.clientWidth+4
        lastWidth=bar.clientWidth
        previous=current
      }
    }
    const resize=new ResizeObserver(align)
    const observe=()=>{
      resize.disconnect()
      resize.observe(bar)
      Array.from(bar.children).forEach(item=>resize.observe(item))
      align()
    }
    observe()
    const changes=new MutationObserver(records=>{
      if(records.some(r=>r.type==='childList'))observe()
      else align()
    })
    changes.observe(bar,{subtree:true,childList:true,attributeFilter:['aria-pressed','aria-selected','aria-current']})
    return ()=>{resize.disconnect();changes.disconnect()}
  },[])
  return <nav {...props} ref={ref} className={'officeSegments '+className}>{children}</nav>
}
