'use client'
import {useRouter} from 'next/navigation'
export default function Row({href,children,style}:{href:string,children:React.ReactNode,style:string}){
 const router=useRouter()
 return <div className={style} onDoubleClick={e=>{if(!(e.target as HTMLElement).closest('a,button,form'))router.push(href)}} onClick={e=>{if(matchMedia('(pointer: coarse)').matches&&!(e.target as HTMLElement).closest('a,button,form'))router.push(href)}}>{children}</div>
}
