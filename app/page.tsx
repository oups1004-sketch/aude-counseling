import {admin} from "./lib/tat";
import Home from "./Home";
import {supabaseAdminRequest} from "./lib/supabase";
import {table,Post} from "./journal/data";

export default async function Page(){
  const posts:Post[]=await supabaseAdminRequest(table+"?select=id,title,topic,cover,video&published=is.true&order=issue_date.desc,id.desc&limit=3")
    .then(r=>r.json()).catch(()=>[]);
  return <Home graduated={process.env.AUDE_MASTERS_AWARDED==="true" || await admin()} journal={
    <section className="section homeJournal" id="journal">
      <p className="sectionNumber">04 / AUDE JOURNAL</p>
      <div className="journalHeading"><h2>저널</h2><a href="/journal">전체 보기 ↗</a></div>
      {posts.length?<div className="journalStrip">{posts.map(p=>{
        const videoId=p.video?.split("watch?v=")[1];
        const src=p.cover||(videoId?"https://i.ytimg.com/vi/"+videoId+"/hqdefault.jpg":"");
        return <a key={p.id} href={"/journal?id="+p.id}>
          <div className="journalArt">{src && <img loading="lazy" referrerPolicy="no-referrer" src={src} alt=""/>}{p.video && <span aria-label="영상 포함">▶</span>}</div>
          <small>{p.topic}</small><h3>{p.title}</h3>
        </a>
      })}</div>:<div className="journalArt journalEmpty"><span>첫 글을 준비하고 있습니다.</span></div>}
    </section>
  }/>;
}
