import {redirect} from "next/navigation"
import {admin} from "../../lib/tat"
import {supabaseAdminRequest as db} from "../../lib/supabase"
import {topics,type Post,table,imageUrl,videoUrl} from "../../journal/data"
import {Library,Writer} from './Studio'
import './studio.css'

const valid=(s:string)=>/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s)
async function save(data:FormData){
 "use server"
 if(!await admin())return '로그인이 만료됐어요. 다시 로그인해 주세요.'
 const get=(k:string)=>String(data.get(k)||'').trim()
 const id=get('id'),action=get('action')
 if(id&&!valid(id))return '글 번호를 확인해 주세요.'
 const url=table+(id?'?id=eq.'+id:'')
 try{
  if(action==='delete'){
   if(!id||get('confirm')!=='on')return '삭제 여부를 확인해 주세요.'
   await db(url,{method:'DELETE'})
  }else{
   const post={title:get('title'),topic:get('topic'),body:get('body'),issue_date:get('issue_date'),published:action==='publish',cover:imageUrl(get('cover')),video:videoUrl(get('video'))}
   if(!['draft','publish'].includes(action)||!post.title||post.title.length>150||!post.body||!post.issue_date||!topics.includes(post.topic))return '제목, 본문, 주제와 날짜를 확인해 주세요.'
   if(get('video')&&!post.video)return '유튜브 영상 주소를 확인해 주세요.'
   if(get('cover')&&!post.cover)return '표지 주소를 확인해 주세요.'
   const response=await db(url+(id?'&':'?')+'select=id',{method:id?'PATCH':'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(post)})
   if(!(await response.json()).length)return '저장할 글을 찾지 못했어요.'
  }
  return ''
 }catch{return '저장하지 못했어요. 작성 내용은 그대로 있어요. 연결을 확인해 주세요.'}
}
export default async function Editor({searchParams}:{searchParams:Promise<{edit?:string;saved?:string}>}){
 if(!await admin())redirect('/admin')
 const {edit,saved}=await searchParams
 if(edit){
  if(edit!=='new'&&!valid(edit))redirect('/admin/journal')
  const post:Post|undefined=edit==='new'?undefined:(await (await db(table+'?id=eq.'+edit+'&limit=1')).json())[0]
  if(edit!=='new'&&!post)redirect('/admin/journal')
  return <Writer key={edit} post={post} save={save} today={new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'})}/>
 }
 const rows=await (await db(table+'?select=id,title,topic,issue_date,cover,published,views&order=issue_date.desc,id.desc')).json()
 return <Library rows={rows} saved={saved}/>
}
