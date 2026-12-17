'use client'
import {useRef,useEffect} from 'react'
import {useRouter} from 'next/navigation'
import {X} from 'lucide-react'
export default function Sheet({title,children,back}:{title:string;children:React.ReactNode;back:string}){
 const ref=useRef<HTMLDialogElement>(null),router=useRouter()
 useEffect(()=>{ref.current?.showModal();const old=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=old;window.dispatchEvent(new Event("aude:review"))}},[])
 return <dialog className="requestSheet" aria-label={title} ref={ref} onClose={()=>router.replace(back,{scroll:false})}
 onClick={e=>{if((e.target as HTMLElement).closest('button[value="거절"]')&&!confirm("이 신청을 거절로 표시할까요?"))e.preventDefault()}}>
 <header><strong>{title}</strong><button aria-label="닫기" onClick={()=>ref.current?.close()}><X size={19}/></button></header>{children}</dialog>
}
