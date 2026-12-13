import {redirect} from "next/navigation";
import {admin} from "../../lib/tat";
import {supabaseAdminRequest as db} from "../../lib/supabase";
import {topics,Post,table,imageUrl,videoUrl} from "../../journal/data";
import "../../journal/journal.css";

const home="/admin/journal";
async function save(data:FormData){
  "use server";
  if(!await admin()) redirect("/admin");
  const get=(key:string)=>String(data.get(key)||"").trim();
  const id=get("id"),action=get("action");
  if(id && !/^[0-9a-f-]{36}$/.test(id)) redirect(home);
  const url=id?table+"?id=eq."+id:table;
  if(action==="delete" && id && get("confirm")==="on"){
    await db(url,{method:"DELETE"});
    redirect(home);
  }
  const post={title:get("title"),topic:get("topic"),body:get("body"),issue_date:get("issue_date"),published:action==="publish",cover:imageUrl(get("cover")),video:videoUrl(get("video"))};
  if(!post.title || !post.body || !topics.includes(post.topic) || (get("video")&&!post.video) || (get("cover")&&!post.cover)) redirect(home+"?invalid=1"+(id?"&edit="+id:""));
  await db(url,{method:id?"PATCH":"POST",body:JSON.stringify(post)});
  redirect(home+"?saved=1");
}
export default async function Editor({searchParams}:{searchParams:Promise<{edit?:string;invalid?:string;saved?:string}>}){
 if(!await admin()) redirect("/admin");
 const q=await searchParams;
 const list:Post[]=await (await db(table+"?order=issue_date.desc")).json();
 const p=list.find(x=>x.id===q.edit);
 const today=new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Seoul"});
 return <main className="journal journalAdmin">
  <small>AUDE JOURNAL</small><h1>저널 관리</h1>
  {q.saved && <p role="status">저장했습니다.</p>}
  {q.invalid && <p role="alert">저장하지 못했습니다. 글과 이미지·영상 주소를 확인해 주세요.</p>}
  <nav><a href={home}>새 글</a><a href="/journal">저널 보기 ↗</a></nav>
  <form action={save} key={p?.id||"new"}>
   <input type="hidden" name="id" value={p?.id||""}/>
   <label>제목<input name="title" required maxLength={150} defaultValue={p?.title}/></label>
   <label>주제<select name="topic" defaultValue={p?.topic}>{topics.map(t=><option key={t}>{t}</option>)}</select></label>
   <label>표시 날짜<input type="date" name="issue_date" required defaultValue={p?.issue_date||today}/></label>
   <label>표지 이미지 주소<input type="url" pattern="https://.+" name="cover" defaultValue={p?.cover}/></label>
   <label>본문<textarea rows={14} name="body" required defaultValue={p?.body} placeholder="본문 이미지는 앞뒤로 한 줄씩 비우고 https 이미지 주소를 넣으세요."/></label>
   <label>유튜브 주소 · 선택<input name="video" type="url" defaultValue={p?.video}/></label>
   <div><button name="action" value="draft">{p?.published?"비공개로 저장":"초안 저장"}</button> <button name="action" value="publish">공개하기</button></div>
  </form>
  {p && <form action={save}><input type="hidden" name="id" value={p.id}/><label><input type="checkbox" required name="confirm"/> 이 글을 삭제합니다.</label><button name="action" value="delete">삭제</button></form>}
  {list.map(x=><a key={x.id} className="journalRow" href={home+"?edit="+x.id}>{x.title}<span>{x.published?"공개":"초안"} · 조회 {x.views}</span></a>)}
 </main>
}
