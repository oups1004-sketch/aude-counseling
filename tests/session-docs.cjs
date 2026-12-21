const {PGlite}=require('@electric-sql/pglite')
const assert=require('node:assert/strict')
async function run(){
 const db=new PGlite()
 await db.exec(`create role anon;create role authenticated;create role service_role;
 create table aude_members(id uuid primary key,linked_case uuid,withdrawn_at timestamptz,region text);
 create table member_preview_items(id uuid primary key,client_id uuid,kind text,sender text,details jsonb,review_state text,cancelled_at timestamptz,body text);
 create table aude_form_packets(id uuid,client_id uuid,docs jsonb,titles text,cancelled_at timestamptz,signed_at timestamptz);
 create function aude_review_request(uuid,uuid,text) returns uuid language sql as $$ update public.aude_members set linked_case=gen_random_uuid() where id=$1 returning linked_case $$;`)
 await db.exec(require('fs').readFileSync('supabase/migrations/20261221074000_room_documents.sql','utf8'))
 const m=crypto.randomUUID()
 await db.query('insert into aude_members(id) values($1)',[m])
 for(const [key,expected] of [['assessment',0],['counseling',1],['counseling',1]]){
 const id=crypto.randomUUID()
 await db.query("insert into member_preview_items values($1,$2,'request','client',$3)",[id,m,{docs:[{key}],region:'충북 청주시',receipt:{answers:{'privacy:consent':['동의']}}}])
 await db.query("select aude_review_with_session($1,$2,'등록',$3)",[m,id,{key:'session',sign:true,title:'개인심리상담 동의서'}])
 assert.equal((await db.query('select * from aude_form_packets')).rows.length,expected)
 }
 assert.equal((await db.query('select region from aude_members')).rows[0].region,'충북 청주시')
 await db.close()
 console.log('session and region tests passed')
}
run().catch(e=>{console.error(e.message);process.exit(1)})
