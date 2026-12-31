const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript");
const env={phone:process.env.AUDE_TEST_PHONE,email:process.env.AUDE_TEST_EMAIL,key:process.env.AUDE_DIRECTOR_RESET_KEY};
const phone="01000000000",email="test@example.com",key="fake-secret-for-test-only";
Object.assign(process.env,{AUDE_TEST_PHONE:phone,AUDE_DIRECTOR_RESET_KEY:key});
delete process.env.AUDE_TEST_EMAIL;
function load(path,mocks){
 const r=ts.transpileModule(fs.readFileSync(path,"utf8"),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS},reportDiagnostics:true});
 assert.equal(r.diagnostics.length,0);
 const exports={};new Function("exports","require",r.outputText)(exports,k=>mocks[k]||require(k));return exports;
}
const contactValue=(channel,value)=>typeof value==="string"?value:"";
let admin=false,real={id:"real",linked_case:null,delivery_email:email,preview:false},writes=0,paths=[];
const route=load("app/api/admin/test-account/route.ts",{
 "../../../lib/tat":{admin:async()=>admin},
 "../../../account/contact":{contactValue},
 "../../../lib/room-login":{encodePassword:async()=>"hash"},
 "../../../lib/supabase":{supabaseAdminRequest:async(path,opts={})=>{
   paths.push(path);
   assert.ok(path.includes("preview=is.false"));
   assert.ok(path.includes("test_reset_at=is.null"));
   if(opts.method==="PATCH"){
     assert.ok(path.includes("id=eq.real")&&path.includes("linked_case=is.null")&&!path.includes("delivery_email=eq."));
     const body=JSON.parse(opts.body);assert.ok(body.test_reset_at);assert.equal(body.withdrawn_at,real.withdrawn_at||body.test_reset_at);
     assert.equal(body.session_hash,null);assert.equal(body.session_until,null);
     writes++;real=null;return Response.json([{id:"real"}]);
   }
   return Response.json(real?[real]:[]);
 }}
});
let query="",signupBody=null,signupPreview=false;
const actions=load("app/account/actions.ts",{
 "react":{cache:f=>f},"next/headers":{cookies:async()=>({get:()=>undefined,set:()=>{},delete:()=>{}})},"next/navigation":{redirect:url=>{throw Error("REDIRECT "+url)}},"./regions":{regionValue:()=>"test"},"./room-links":{roomIntent:()=>"",roomReturnDocument:()=>"",roomReturnQuery:()=>""},"./session-policy":{memberSessionPolicy:()=>({until:"2027-01-01",cookie:{}})},"./contact":{contactValue},
 "./phone":{exchangeCode:async()=> "grant",smsReady:true,validBirth:()=>true,consumeGrant:async()=>true},
 "../lib/tat":{admin:async()=>signupPreview,digest:s=>s},"../lib/room-login":{encodePassword:async()=>"hash"},"../lib/supabase":{supabaseAdminRequest:async(path,opts={})=>{
   if(opts.method==="POST"){signupBody=JSON.parse(opts.body);return Response.json([])}
   query=path;return Response.json(path.includes("preview=is.false")?[]:[{id:"preview"}]);
 }}
});
const request=()=>new Request("https://test.example/api");
const post=(id="real",secret=key,origin="https://test.example")=>new Request("https://test.example/api",{method:"POST",headers:{origin,"Content-Type":"application/json"},body:JSON.stringify({id,key:secret,confirm:true})});
(async()=>{
 assert.equal((await route.GET(request())).status,401);admin=true;
 assert.equal((await (await route.GET(request())).json()).id,"real");
 assert.equal((await route.POST(post("real","wrong"))).status,403);
 assert.equal((await route.POST(post("real",key,"https://evil.example"))).status,403);
 assert.equal((await route.POST(post("old"))).status,409);
 real.delivery_email="other@example.com";assert.equal((await route.GET(request())).status,200);
 real.linked_case="case";assert.equal((await route.POST(post())).status,409);real.linked_case=null;
 assert.equal((await route.POST(post())).status,200);assert.equal(writes,1);
 assert.match((await (await route.GET(request())).json()).message,/가입 가능한/);
 assert.equal((await route.POST(post())).status,409);assert.equal(writes,1);
 real={id:"real",linked_case:null,preview:false,withdrawn_at:"2026-12-01T00:00:00Z"};
 assert.match((await (await route.GET(request())).json()).message,/기존 탈퇴 계정/);
 assert.equal((await route.POST(post())).status,200);assert.equal(writes,2);
 assert.equal(await actions.confirmPhone("sms",phone,"ticket","123456"),"grant");assert.match(query,/preview=is.false/);
 assert.equal(await actions.confirmPhone("sms","01011111111","ticket","123456"),"duplicate");assert.doesNotMatch(query,/preview=is.false/);
 async function signup(number,address){
   const f=new FormData();
   for(const [k,v] of Object.entries({action:"signup",channel:"sms",phone:number,email:address,password:"testpassword",confirm:"testpassword",name:"test",year:"1990",month:"01",day:"01",gender:"남성",age:"yes",privacy:"yes",grant:"grant"}))f.set(k,v);
   await assert.rejects(actions.submitAccount(f),/REDIRECT \/account\?saved=joined/);
 }
 await signup(phone,email);assert.equal(signupBody.test_signup,true);
 await signup(phone,"other@example.com");assert.equal(signupBody.test_signup,true);
 await signup("01011111111",email);assert.equal(signupBody.test_signup,undefined);
 signupPreview=true;await signup(phone,email);assert.equal(signupBody.test_signup,undefined);
 assert.equal(await actions.confirmPhone("sms",phone,"ticket","123456"),"grant");
 delete process.env.AUDE_DIRECTOR_RESET_KEY;
 assert.equal((await route.GET(request())).status,503);
 assert.equal(await actions.confirmPhone("sms",phone,"ticket","123456"),"duplicate");
 console.log("PASS test reset authorization, real account scope, preview isolation, ordinary duplicate prevention");
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{
 for(const [k,v] of Object.entries({AUDE_TEST_PHONE:env.phone,AUDE_TEST_EMAIL:env.email,AUDE_DIRECTOR_RESET_KEY:env.key}))if(v===undefined)delete process.env[k];else process.env[k]=v;
});
