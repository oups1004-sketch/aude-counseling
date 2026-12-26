// No live credentials or database required. Exercise the actual server action with isolated adapters.
const assert=require("node:assert/strict"), fs=require("node:fs"), ts=require("typescript");
const {createHash}=require("node:crypto");
const modules={};
function load(name){
 const source=fs.readFileSync("app/account/"+name+".ts","utf8");
 const out=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS},reportDiagnostics:true});
 assert.equal(out.diagnostics.length,0);
 const exports=modules["./"+name]={};
 new Function("exports","require",out.outputText)(exports,k=>modules[k]||require(k));
 return exports;
}
const cookies=new Map(),writes=[],updates=[];
let preview=false, testMember=false, stored=null, wrongPassword=false;
const now=Date.now;
const digest=s=>createHash("sha256").update(s).digest("hex");
const jar={
 get:name=>cookies.has(name)?{value:cookies.get(name)}:undefined,
 set:(name,value,options)=>{cookies.set(name,value);writes.push({name,value,options});},
 delete:x=>cookies.delete(typeof x==="string"?x:x.name)
};
Object.assign(modules,{
 "react":{cache:f=>f},
 "next/headers":{cookies:async()=>jar},
 "next/navigation":{redirect:url=>{throw Error("REDIRECT "+url)}},
 "./regions":{regionValue:()=>"충북 청주시"},
 "./contact":{contactValue:(_channel,value)=>typeof value==="string"?value:""},
 "./phone":{channels:{sms:true},smsReady:true,consumeGrant:async()=>true,validBirth:()=>true},
 "../lib/tat":{admin:async()=>preview,digest,sign:digest},
 "../lib/room-login":{encodePassword:async()=>"hash",passwordMatches:async()=>!wrongPassword},
 "../lib/supabase":{supabaseAdminRequest:async(path,options={})=>{
  if(path.includes("aude_signin_attempt"))return Response.json(true);
  if(options.method==="PATCH"){
   const body=JSON.parse(options.body);updates.push({path,body});
   stored=body;
   return Response.json([{id:"member"}]);
  }
  if(path.includes("select=id,password_digest"))return Response.json([{id:"member",password_digest:"hash",preview:testMember}]);
  if(path.includes("session_hash=eq.")&&stored?.session_hash&&Date.parse(stored.session_until)>Date.now()&&path.includes(stored.session_hash))return Response.json([{id:"member"}]);
  return Response.json([]);
 }}
});
const links=load("room-links"), policy=load("session-policy"), {submitAccount,currentMember,messageStatus}=load("actions");
const id="11111111-1111-1111-1111-111111111111",member="22222222-2222-2222-2222-222222222222";
const doc="/forms?id="+id+"&member="+member+"&app=1";
function form(values={}){
 const f=new FormData();
 for(const [k,v] of Object.entries({action:"login",identifier:"01012345678",password:"testpassword",view:"schedule",...values}))f.set(k,v);
 return f;
}
async function expectRedirect(f,path){
 await assert.rejects(submitAccount(f),e=>e.message==="REDIRECT "+path);
}
function sessionCookie(){return writes.findLast(x=>x.name==="aude_verified_member"||x.name==="aude_member_preview");}
(async()=>{
 assert.equal(links.roomReturnQuery("schedule",""),"view=schedule");
 assert.equal(links.roomReturnQuery("chat",""),"view=chat");
 for(const view of ["home","profile","requests","papers","payments"])assert.equal(links.roomReturnQuery(view,""),"view="+view);
 assert.equal(links.roomReturnQuery("apply","assessment"),"apply=assessment&view=apply");
 assert.equal(links.roomReturnQuery("apply","bad"),"");
 assert.equal(links.roomReturnDocument(doc),doc);
 for(const bad of ["https://evil.example","//evil.example","/admin","/forms?office=1&id="+id+"&member="+member,doc+"&id="+id,doc+"&print=1",doc+"#x","/forms?id=x&member=y"])assert.equal(links.roomReturnDocument(bad),"");
 assert.equal(links.roomReturnQuery(["chat","schedule"],["assessment"],"//evil.example"),"");
 assert.equal(policy.memberSessionPolicy(true,false,0).cookie.maxAge,2592000);
 assert.equal(policy.memberSessionPolicy(false,false,0).cookie.maxAge,3600);
 assert.equal(policy.memberSessionPolicy(true,true,0).cookie.sameSite,"strict");
 // Cross-site top-level GET session cookie; browser enforcement is covered by SameSite semantics.
 await expectRedirect(form({keepSession:"yes"}),"/account?view=schedule");
 let c=sessionCookie();
 assert.equal(c.options.maxAge,2592000);assert.equal(c.options.sameSite,"lax");assert.equal(c.options.httpOnly,true);assert.equal(c.options.secure,process.env.NODE_ENV==="production");assert.equal(c.options.path,"/");
 assert.equal(stored.session_hash,digest(c.value));assert.ok(Math.abs(Date.parse(stored.session_until)-Date.now()-2592000000)<2000);
 assert.match(updates.at(-1).path,/password_digest=eq.hash/);
 assert.equal((await currentMember()).id,"member");
 Date.now=()=>Date.parse(stored.session_until)+1;
 assert.equal(await currentMember(),null);
 assert.equal((await messageStatus("member")).authenticated,false);
 Date.now=now;
 await expectRedirect(form({action:"logout"}),"/account");
 assert.equal(stored.session_hash,null);assert.equal(cookies.has("aude_verified_member"),false);
 await expectRedirect(form({view:"chat",remember:"yes"}),"/account?view=chat");
 assert.equal(sessionCookie().options.maxAge,3600);assert.ok(cookies.has("aude_login_id"));
 await expectRedirect(form({view:"apply",apply:"counseling"}),"/account?apply=counseling&view=apply");
 await expectRedirect(form({return:doc}),doc);
 await expectRedirect(form({return:"//evil.example"}),"/account?view=schedule");
 wrongPassword=true;
 const count=writes.filter(x=>x.name==="aude_verified_member").length;
 await expectRedirect(form({view:"chat",return:doc,keepSession:"yes"}),"/account?mode=login&via=phone&view=chat&return="+encodeURIComponent(doc)+"&error=login");
 assert.equal(writes.filter(x=>x.name==="aude_verified_member").length,count);
 wrongPassword=false;
 await expectRedirect(form({action:"reset",identifier:"",channel:"sms",phone:"01012345678",confirm:"testpassword",view:"schedule"}),"/account?mode=login&changed=1&via=phone&view=schedule");
 assert.equal(stored.session_hash,null);
 preview=true;
 await expectRedirect(form({keepSession:"yes"}),"/account?view=schedule");
 assert.equal(sessionCookie().name,"aude_member_preview");assert.equal(sessionCookie().options.maxAge,3600);assert.equal(sessionCookie().options.sameSite,"strict");
 preview=false;testMember=true;
 await expectRedirect(form({keepSession:"yes"}),"/account?view=schedule");
 assert.equal(sessionCookie().options.maxAge,3600);
 console.log("PASS member session duration, cookie security, revocation, login return targets, reset, retries and preview isolation");
})().catch(e=>{Date.now=now;console.error(e);process.exitCode=1});
