const fs=require('fs'),ts=require('typescript'),assert=require('node:assert/strict')
require.extensions['.ts']=(m,p)=>m._compile(ts.transpileModule(fs.readFileSync(p,'utf8'),{compilerOptions:{target:9,module:1}}).outputText,p)
const {sessions,payment}=require('../app/account/session-history')
const s=sessions(['완료','취소','불참','완료','예약','완료'].map((status,i)=>({id:i,data:{startAt:'2027-01-0'+(i+1),kind:i===5?'해석상담':'개인상담',status,type:'aude-appointment'}})),Date.parse('2027-01-04'))
assert.deepEqual([...s.numbers],[[0,1],[3,2],[4,3]])
const c={amount:80000,payments:[]}
assert.equal(payment(c),'결제 대기')
c.payments.push({amount:80000,direction:'receipt'})
assert.equal(payment(c),'결제 완료')
c.payments.push({amount:80000,direction:'refund'})
assert.equal(payment(c),'전액 환불')
const {defaults,readAnswers}=require('../app/forms/model')
let docs=defaults.filter(d=>['privacy','counseling'].includes(d.key)),f=new FormData()
for(const d of docs)for(const field of d.fields.filter(v=>v.required)){
const k=d.key+':'+field.id
if(field.id==='familyMembers')f.set(k+'.skip','yes')
else f.set(k,({job:'상담 때 이야기하고 싶어요.',goal:'아직 잘 모르겠어요.',level:'0',deliveryEmail:'test@example.org'})[field.id]||field.choices?.split('|')[0]||(field.type==='동의'?'동의':'test'))
}
f.set('counseling:past','있어요')
let a=readAnswers(docs,f)
assert.equal(a['counseling:past'],undefined)
assert.equal(a['counseling:goal'][0],'아직 잘 모르겠어요.')
assert.equal(a['counseling:job'][0],'상담 때 이야기하고 싶어요.')
f.set('privacy:historyConsent','동의')
assert.equal(readAnswers(docs,f)['counseling:past'][0],'있어요')
console.log('form, billing, session checks passed')
async function run(){
const db=new (require('@electric-sql/pglite').PGlite)()
await db.exec(`create role anon;create role authenticated;create role service_role;
create table aude_members(id uuid primary key, name text,case_no text,linked_case uuid,withdrawn_at timestamptz);
create table counseling_requests(id uuid primary key,data jsonb);
create table member_preview_items(id uuid primary key,client_id uuid,kind text,sender text,body text,details jsonb,review_state text,seen boolean,sent_at timestamptz,purge_at timestamptz);`)
await db.exec(fs.readFileSync('supabase/migrations/20261221040000_room_cancellation.sql','utf8'))
const [m,c,r,b,x]=Array.from({length:5},()=>crypto.randomUUID())
await db.exec(`insert into aude_members(id,linked_case) values('${m}','${c}');insert into member_preview_items(id,client_id,kind,sender) values('${r}','${m}','request','client');insert into counseling_requests values('${b}','{"clientId":"${c}","type":"aude-appointment","version":1,"status":"예약","startAt":"2099-01-01"}')`)
const test=async(q,v)=>assert.equal((await db.query('select '+q+' as ok')).rows[0].ok,v)
await test(`aude_cancel_application('${m}','${x}','')`,false)
await test(`aude_cancel_application('${m}','${r}','test')`,true)
await test(`(select state from aude_request_queue)`,'취소')
await assert.rejects(db.exec("update member_preview_items set review_state='등록'"),/already cancelled/)
for(let i=0;i<2;i++)await test(`aude_booking_message('${m}','${b}',1,'test')`,true)
await test("(select count(*)::int from member_preview_items where kind='chat')",1)
console.log('database checks passed')
await db.close()
}
run()
