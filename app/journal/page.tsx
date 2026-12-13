import {notFound} from "next/navigation";
import {supabaseAdminRequest as db} from "../lib/supabase";
import {table,topics,imageUrl,Post} from "./data";
import "./journal.css";

export default async function Journal({searchParams}:{searchParams:Promise<{id?:string;topic?:string}>}){
  const {id,topic}=await searchParams;
  const filter=topic && topics.includes(topic)?topic:"";
  if(id && !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(id)) notFound();
  const path=table+"?published=is.true&order=issue_date.desc,id.desc"+(id?"&id=eq."+id:"&select=id,topic,issue_date,title,cover,video"+(filter?"&topic=eq."+encodeURIComponent(filter):""));
  const posts:Post[]=await (await db(path)).json();
  if(id){
    const post=posts[0];
    if(!post) notFound();
    await db("/rest/v1/rpc/aude_view_post",{method:"POST",body:JSON.stringify({post_id:id})}).catch(()=>null);
    return <main className="journal reading">
      <a href="/journal">← 저널</a>
      <article>
        <small>{post.topic}　·　{post.issue_date}</small>
        <h1>{post.title}</h1>
        {post.cover && <img src={post.cover} referrerPolicy="no-referrer" alt=""/>}
        {post.body.split(/\n\s*\n/).map((p,i)=>{
          const src=imageUrl(p.trim());
          return src?<img key={i} src={src} referrerPolicy="no-referrer" alt=""/>:<p key={i}>{p}</p>
        })}
        {post.video && <a className="journalLink" href={post.video} rel="noreferrer" target="_blank">▶ 유튜브에서 보기 ↗</a>}
      </article>
    </main>
  }
  return <main className="journal">
    <small>AUDE JOURNAL</small><h1>저널</h1>
    <nav>{["",...topics].map(t=><a key={t} aria-current={filter===t?"page":undefined} href={t?"/journal?topic="+encodeURIComponent(t):"/journal"}>{t||"전체"}</a>)}</nav>
    {!posts.length && <p>{filter?"이 주제의 글은 아직 없습니다.":"첫 글을 준비하고 있습니다."}</p>}
    {posts.map(p=><a className="journalRow" key={p.id} href={"/journal?id="+p.id}>
      <div><small>{p.topic}　·　{p.issue_date}{p.video?"　▶ 영상":""}</small><h2>{p.title}</h2></div>
      {p.cover && <img src={p.cover} referrerPolicy="no-referrer" alt=""/>}
    </a>)}
  </main>
}
