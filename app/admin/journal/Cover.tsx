'use client'
import {useState} from 'react'
export default function Cover({initial,onChange,onBusy}:{initial:string;onChange?:(url:string)=>void;onBusy?:(v:boolean)=>void}){
 const [url,set]=useState(initial),[busy,wait]=useState(false),[error,fail]=useState('')
 async function upload(file:File){
 onBusy?.(true);wait(true);fail('')
 try{if(file.size>15000000)throw Error()
 const image=await createImageBitmap(file)
 const scale=Math.min(1,1440/Math.max(image.width,image.height)),canvas=document.createElement('canvas')
 canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale)
 canvas.getContext('2d')!.drawImage(image,0,0,canvas.width,canvas.height);image.close()
 const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/webp',.8))
 if(!blob||blob.size>900000)throw Error()
 const r=await fetch('/api/admin/journal-cover',{method:'POST',body:blob})
 if(!r.ok)throw Error()
 const uploaded=(await r.json()).url;set(uploaded);onChange?.(uploaded)
 }catch{fail('이미지를 올리지 못했습니다. 15MB 이하의 작은 사진으로 다시 시도해 주세요.')}finally{wait(false);onBusy?.(false)}
 }
 return <div style={{width:'100%'}}><input name="cover" type="hidden" value={url}/>{url&&<img src={url} alt="표지 미리보기" style={{width:'100%',maxHeight:260,objectFit:'cover',borderRadius:14}}/>}
 <button type="button" disabled={busy} onClick={()=>document.getElementById('coverPicker')?.click()}>{busy?'압축 중…':url?'표지 교체':'＋ 표지 첨부'}</button>
 <input id="coverPicker" hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)void upload(f);e.target.value=''}}/>
 {url&&<button type="button" disabled={busy} onClick={()=>{set('');onChange?.('')}}>표지 제거</button>}
 {error&&<p role="alert">{error}</p>}</div>
}
