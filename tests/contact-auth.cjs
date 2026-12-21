// Run with node tests/contact-auth.cjs. No network or credentials required.
const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript");
const {PGlite}=require("@electric-sql/pglite");
const entries=new Map(), patches=[], created=[];
let last, reject=false;
const env={AUDE_KAKAO_ENABLED:"true",AUDE_EMAIL_ENABLED:"true",RESEND_API_KEY:"test",AUDE_EMAIL_FROM:"auth@example.com",
  SOLAPI_API_KEY:"test",SOLAPI_API_SECRET:"test",SOLAPI_PF_ID:"pf",SOLAPI_AUTH_TEMPLATE_ID:"ka"};
const mock={
  "../lib/tat":{admin:async()=>false,sign:v=>require("node:crypto").createHash("sha256").update(v).digest("hex"),digest:v=>v},
  "../lib/room-login":{encodePassword:async()=>"hash",passwordMatches:async()=>true},
  "next/headers":{cookies:async()=>({set(){},delete(){}})},
  "next/navigation":{redirect:url=>{throw Error(url)}},
  "../lib/supabase":{supabaseAdminRequest:async(path,opts={})=>{
    const body=JSON.parse(opts.body||'{}');
    if(path.endsWith("reserve_signup_code")){
      entries.set(body.ticket,body.signature);return Response.json(true);
    }
    if(path.endsWith("check_signup_code")){
      const ok=entries.get(body.ticket)===body.signature;
      if(ok)entries.delete(body.ticket);
      return Response.json(ok);
    }
    if(path.endsWith("aude_signin_attempt"))return Response.json(true);
    if(body.phone_verified_at && opts.method==="PATCH"){assert.equal(body.email,null);assert.equal(body.phone,"01000000000");}
    if(opts.method==="POST")created.push(body);
    if(opts.method==="PATCH")patches.push(path);
    return Response.json([{id:1}]);
  }}
};
async function send(url,options){
  const data=JSON.parse(options.body);
  if(url==="https://api.resend.com/emails"){
    last=data.text.match(/[0-9]{6}/)[0];return Response.json({id:"id"});
  }
  assert.equal(url,"https://api.solapi.com/messages/v4/send-many/detail");
  const m=data.messages[0];
  assert.equal(m.type,"ATA");assert.equal(m.kakaoOptions.disableSms,true);
  last=m.kakaoOptions.variables["#{인증번호}"];
  return Response.json({groupInfo:{groupId:"id"},failedMessageList:reject?[{}]:[]});
}
for(const name of ["contact","regions","phone","actions"]){
  const out=ts.transpileModule(fs.readFileSync("app/account/"+name+".ts","utf8"),
    {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
  const exports=mock["./"+name]={};
  new Function("exports","require","process","fetch",out)(exports,k=>mock[k]||require(k),{env},send);
}
const {requestCode,confirmPhone,submitAccount}=mock["./actions"];
const phone="01000000000",email="EXAMPLE+test@example.com";
async function form(channel,action){
  const ticket=await requestCode(channel,channel==="email"?email:phone,action==="reset");
  assert.ok(ticket);
  const f=new FormData();
  for(const [k,v] of Object.entries({phone,email,ticket,channel,action,code:last,year:"1995",month:"01",day:"02",name:"Test",gender:"기타",age:"yes",privacy:"yes",password:"abcdefghijkl",confirm:"abcdefghijkl"}))f.set(k,v);
  const grant=await confirmPhone(channel,phone,ticket,last,action==="reset");
  assert.ok(grant);
  assert.equal(await confirmPhone(channel,phone,ticket,last,action==="reset"),"");
  f.set("grant",grant);
  return f;
}
(async()=>{
  assert.equal(await requestCode("sms",phone),"");
  assert.equal(await requestCode("email","a@b.com\nCc:bad"),"");
  reject=true; assert.equal(await requestCode("kakao",phone),"");reject=false;
  assert.equal(await requestCode("email",email),"");
  const f=await form("kakao","signup");
  f.set("password","1234567");f.set("confirm","1234567");await assert.rejects(submitAccount(f),/error=input/);
  f.set("password","12345678");f.set("confirm","12345678");
  await assert.rejects(submitAccount(f),/error=region/);
  f.set("province","충북");await assert.rejects(submitAccount(f),/error=region/);
  f.set("city","수원시");await assert.rejects(submitAccount(f),/error=region/);
  f.set("city","청주시");
  f.delete("phone");await assert.rejects(submitAccount(f),/error=input/);
  f.set("phone",phone);f.set("action","reset");await assert.rejects(submitAccount(f),/error=code/);
  f.set("action","signup");f.set("phone","01011112222");await assert.rejects(submitAccount(f),/error=code/);
  f.set("phone",phone);await assert.rejects(submitAccount(f),/^Error: \/account$/);
  assert.equal(created[0].region,"충북 청주시");
  assert.equal(created[0].delivery_email,email.toLowerCase());assert.equal(created[0].phone,phone);assert.ok(created[0].phone_verified_at);
  await assert.rejects(submitAccount(f),/error=code/);
  const sejong=await form("kakao","signup");sejong.set("province","세종시");
  await assert.rejects(submitAccount(sejong),/^Error: \/account$/);
  assert.ok(created[1].phone_verified_at);assert.equal(created[1].email,null);
  await assert.rejects(submitAccount(await form("kakao","reset")),/changed=1/);
  assert.match(patches[0],/phone=eq.01000000000&email=is.null&phone_verified_at=not.is.null/);
  const old=await form("kakao","signup");
  old.set("action","login");old.set("identifier",email);
  await assert.rejects(submitAccount(old),/error=code/);
  old.set("ticket",await requestCode("kakao",phone,false,true));old.set("code",last);old.set("grant",await confirmPhone("kakao",phone,old.get("ticket"),last,false,true));
  await assert.rejects(submitAccount(old),/^Error: \/account$/);
  assert.match(patches[1],/email=eq.example%2Btest%40example.com/);
  const db=new PGlite();
  await db.exec("create table aude_members(phone text not null,preview boolean not null,verified_at timestamptz,unique(preview,phone));insert into aude_members values('01000000000',false,now());");
  await db.exec(fs.readFileSync("supabase/migrations/20261215130000_member_contact.sql","utf8"));
  for(const row of created){
    const insert=()=>db.query("insert into aude_members(phone,preview,verified_at,email,phone_verified_at) values($1,false,now(),$2,$3)",[phone,row.email,row.phone_verified_at]);
    if(row.email)await insert();
    await assert.rejects(insert(),/unique/);
  }
  assert.equal((await db.query("select count(*)::int as n from aude_members where phone_verified_at is not null")).rows[0].n,1);
  await db.close();
  console.log("PASS contact auth, OTP isolation, required phone, recovery and migration");
})().catch(e=>{console.error(e);process.exitCode=1});
