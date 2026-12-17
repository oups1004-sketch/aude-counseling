'use client'
import {Paperclip} from 'lucide-react'
import {useState,type ComponentPropsWithoutRef,type Ref} from 'react'
import './attachment.css'
type Props=Omit<ComponentPropsWithoutRef<'input'>,'type'|'value'> & {caption:string;inputRef?:Ref<HTMLInputElement>;hint?:string}
export default function Attachment({caption,inputRef,hint,onChange,...props}:Props){
 const [filename,show]=useState('')
 return <span className="attachmentPicker">
 <Paperclip size={18} aria-hidden="true"/><span>{filename||caption}</span>{hint&&<small>{hint}</small>}
 <input {...props} type="file" aria-label={caption} ref={inputRef} onChange={e=>{onChange?.(e);show(e.currentTarget.files?.[0]?.name||'')}}/>
 </span>
}
