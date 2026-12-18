'use client'
import {useEffect,useRef,useState} from 'react'
import {BookOpen,ArrowUpRight,Plus,ChevronRight} from 'lucide-react'
import OfficeSegments from '../OfficeSegments'
import Cover from './Cover'
import {type Post,topics,imageUrl,videoUrl} from '../../journal/data'

const home='/admin/journal'
type Summary=Omit<Post,'body'|'video'>
export function Library({rows,saved}:{rows:Summary[];saved?:string}){
 const [mode,setMode]=useState(0),[q,search]=useState(''),[topic,choose]=useState('')
 const term=q.trim().toLowerCase()
 const visible=rows.filter(p=>(!mode||p.published===(mode===1))&&(!topic||p.topic===topic)&&p.title.toLowerCase().includes(term))
 return <main className="journalAdmin studio">
 <header><h1>저널 관리</h1><a href="/journal" target="_blank" rel="noreferrer">저널 보기 <ArrowUpRight size={15}/></a><a className="write" href={home+'?edit=new'}><Plus size={16}/>새 글 작성</a></header>
 {saved&&<p role="status">{saved==='delete'?'글을 삭제했어요.':'저장했어요.'}</p>}
 <div className="journalTools"><OfficeSegments aria-label="발행 상태">{['전체 글','공개 중','임시저장'].map((v,i)=><button key={v} aria-pressed={mode===i} onClick={()=>setMode(i)}>{v}</button>)}</OfficeSegments>
 <input type="search" value={q} placeholder="제목 검색" aria-label="제목 검색" onChange={e=>search(e.target.value)}/>
 <select aria-label="주제 필터" value={topic} onChange={e=>choose(e.target.value)}><option value="">전체 주제</option>{topics.map(t=><option key={t}>{t}</option>)}</select></div>
 <section>{visible.map(p=><a className="storyItem" href={home+'?edit='+p.id} key={p.id}>
 {imageUrl(p.cover)?<img loading="lazy" width="78" height="54" src={p.cover} alt="" referrerPolicy="no-referrer"/>:<BookOpen size={20}/>}
 <div><strong>{p.title}</strong><small>{p.topic}　·　{p.issue_date}　·　조회 {(p.views||0).toLocaleString()}</small></div>
 <span data-live={p.published}>{p.published?'공개':'초안'}</span><ChevronRight size={16}/></a>)}
 {!visible.length&&<p>{rows.length?'조건에 맞는 글이 없어요.':'첫 글을 작성해 보세요.'}</p>}</section>
 </main>
}
export function Writer({post,today,save}:{post?:Post;today:string;save:(data:FormData)=>Promise<string>}){
 const initial={title:post?.title||'',topic:post?.topic||topics[0],issue_date:post?.issue_date||today,cover:post?.cover||'',body:post?.body||'',video:post?.video||''}
 const [form,set]=useState(initial),[hint,note]=useState(''),[error,warn]=useState(''),[busy,lock]=useState(false),[upload,wait]=useState(false)
 const [recovery,offer]=useState<typeof form>(),[version,bump]=useState(0)
 const preview=useRef<HTMLDialogElement>(null),done=useRef(false)
 const key='aude:journal:'+(post?.id||'new')
 useEffect(()=>{const end=()=>{done.current=true};window.addEventListener('office-logout',end);return()=>window.removeEventListener('office-logout',end)},[])
 const dirty=Object.keys(initial).some(k=>initial[k as keyof typeof form]!==form[k as keyof typeof form])
 useEffect(()=>{try{const v=sessionStorage.getItem(key);if(v)offer(JSON.parse(v))}catch{}},[key])
 useEffect(()=>{
  if(recovery||done.current)return
  function persist(){
   if(done.current)return
   try{if(dirty)sessionStorage.setItem(key,JSON.stringify(form));else sessionStorage.removeItem(key)
    note(dirty?'이 탭에 자동 저장됨':'')}catch{note('자동 저장 불가 · 직접 저장해 주세요')}
  }
  function leave(e:BeforeUnloadEvent){if((dirty||upload)&&!done.current){persist();e.preventDefault();e.returnValue=true}}
  const timer=setTimeout(persist,600)
  window.addEventListener('beforeunload',leave)
  window.addEventListener('pagehide',persist)
  return ()=>{clearTimeout(timer);window.removeEventListener('beforeunload',leave);window.removeEventListener('pagehide',persist)}
 },[form,key,dirty,upload,recovery])
 const field=(k:keyof typeof form)=>({value:form[k],onChange:(e:{target:{value:string}})=>set({...form,[k]:e.target.value})})
 async function submit(action:string){
  if(busy||upload||done.current)return
  if(action==='delete'&&!confirm('이 글을 영구 삭제할까요?'))return
  if(action==='draft'&&post?.published&&!confirm('공개된 글을 비공개로 전환할까요?'))return
  lock(true);warn('')
  const data=new FormData()
  Object.entries(form).forEach(([k,v])=>data.set(k,v))
  data.set('id',post?.id||'');data.set('action',action)
  if(action==='delete')data.set('confirm','on')
  try{
   const message=await save(data)
   if(message){warn(message);lock(false);return}
   done.current=true
   try{sessionStorage.removeItem(key)}catch{}
   location.replace(home+'?saved='+action)
  }catch{warn('연결을 확인해 주세요. 작성 내용은 유지했어요.');lock(false)}
 }
 return <main className="journalAdmin studio" data-office-dirty={dirty} data-office-busy={busy||upload}>
 <header><h1>{post?'글 수정':'새 글 작성'}</h1><a href={home}>목록으로</a></header>
 {recovery&&<p role="status">이 탭에 작성하던 글이 있어요. <button onClick={()=>{set(recovery);bump(version+1);offer(undefined)}}>복구</button> <button onClick={()=>{try{sessionStorage.removeItem(key)}catch{}offer(undefined)}}>버리기</button></p>}
 <fieldset disabled={busy||!!recovery}>
 <input className="postTitle" placeholder="제목을 입력하세요" aria-label="제목" maxLength={150} {...field('title')}/>
 <div className="postMeta"><label>주제<select {...field('topic')}>{topics.map(t=><option key={t}>{t}</option>)}</select></label><label>발행일<input type="date" {...field('issue_date')}/></label></div>
 <Cover key={version} initial={form.cover} onChange={cover=>set(v=>({...v,cover}))} onBusy={wait}/>
 <textarea aria-label="본문" placeholder="본문을 작성하세요. 본문 이미지 주소는 앞뒤에 빈 줄을 두세요." {...field('body')}/>
 <details open={!!post?.video}><summary>유튜브 영상 첨부</summary><input type="url" aria-label="유튜브 주소" placeholder="https://" {...field('video')}/></details>
 {post&&<button className="removePost" disabled={upload} onClick={()=>submit('delete')}>글 삭제</button>}
 <footer>{error?<span role="alert">{error}</span>:<small role="status">{busy?'저장 중…':hint}</small>}
 <button onClick={()=>preview.current?.showModal()}>미리보기</button><button disabled={upload} onClick={()=>submit('draft')}>{post?.published?'비공개로 저장':'초안 저장'}</button><button disabled={upload} className="write" onClick={()=>submit('publish')}>{post?.published?'수정 후 공개':'공개하기'}</button></footer>
 </fieldset>
 <dialog ref={preview}><button onClick={()=>preview.current?.close()}>닫기</button><small>{form.topic} · {form.issue_date}</small><h1>{form.title}</h1>
 {imageUrl(form.cover)&&<img src={form.cover} alt="" referrerPolicy="no-referrer"/>}
 {form.body.split(/\n\s*\n/).map((s,i)=>imageUrl(s)?<img key={i} src={s.trim()} alt="" referrerPolicy="no-referrer"/>:<p key={i}>{s}</p>)}
 {videoUrl(form.video)&&<a href={videoUrl(form.video)} target="_blank" rel="noreferrer">유튜브 영상 확인 ↗</a>}</dialog></main>
}
