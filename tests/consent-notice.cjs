const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript')
require.extensions['.ts']=(m,p)=>m._compile(ts.transpileModule(fs.readFileSync(p,'utf8'),{compilerOptions:{target:9,module:1}}).outputText,p)
const id='11111111-1111-4111-8111-111111111111',ref='22222222-2222-4222-8222-222222222222'
process.env.AUDE_RELAY_SOLAPI_API_KEY='mock'
process.env.AUDE_RELAY_SOLAPI_API_SECRET='mock'
process.env.AUDE_RELAY_TOKEN='a'.repeat(64)
let delivery=null,eligible=true,preview=false,memberPhone='01012345678',sent=[],fail=false,dbCalls=0
const result=x=>({ok:true,json:async()=>x})
require.cache[require.resolve('../app/lib/supabase')]={exports:{supabaseAdminRequest:async(path,opts={})=>{
 dbCalls++
 if(path.startsWith('/rest/v1/aude_members'))return result([{name:'홍길동',phone:memberPhone,phone_verified_at:'2026-12-30',preview}])
 assert(path.startsWith('/rest/v1/aude_form_packets?'))
 const q=new URL('https://mock.invalid'+path).searchParams
 assert.equal(q.get('client_id'),'eq.'+id)
 assert.equal(q.get('signed_at'),'is.null')
 assert.equal(q.get('cancelled_at'),'is.null')
 assert.equal(q.get('docs'),'cs.[{"key":"session"}]')
 if(!eligible||q.has('id')&&q.get('id')!=='eq.'+ref)return result([])
 if(opts.method==='PATCH'){
  const match=q.get('delivery')
  if(match!== (delivery===null?'is.null':'eq.'+delivery))return result([])
  delivery=JSON.parse(opts.body).delivery
  return result([{id:ref,delivery}])
 }
 return result([{id:ref,delivery}])
}}}
require.cache[require.resolve('../app/lib/office-relay')]={exports:{relay:async(path,body)=>{
 assert.equal(path,'send')
 assert.equal(body.messages.length,1)
 sent.push(body.messages[0])
 if(fail)throw Error('timeout')
 return result({groupInfo:{groupId:'mock',count:{registeredFailed:0}}})
}}}
const {notifyConsent}=require('../app/forms/delivery')
;(async()=>{
 assert.equal(await notifyConsent('invalid'),'unavailable')
 assert.equal(dbCalls,0)
 assert.equal(await notifyConsent(id,ref),'accepted')
 assert.equal(delivery,'알림톡 발송 접수')
 assert.deepEqual(sent[0].kakaoOptions.variables,{'#{이름}':'홍길동','#{서류ID}':ref,'#{회원ID}':id})
 assert.equal(sent[0].kakaoOptions.templateId,'KA01TP261229234721143ZHAJskppE5w')
 assert.equal(sent[0].kakaoOptions.disableSms,false)
 assert.equal(sent[0].from,'07045071330')
 assert.equal(sent[0].text,undefined)
 assert.equal(await notifyConsent(id,ref),'already')
 assert.equal(sent.length,1)
 assert.equal(await notifyConsent(id,ref,'sms',true),'accepted')
 assert(sent[1].text.includes('https://www.audecounseling.com/forms?id='+ref+'&member='+id))
 assert.equal(sent[1].type,'LMS')
 eligible=false
 assert.equal(await notifyConsent(id,ref,'kakao',true),'unavailable')
 eligible=true;preview=true
 assert.equal(await notifyConsent(id,ref,'kakao',true),'unavailable')
 preview=false;memberPhone='unverified'
 assert.equal(await notifyConsent(id,ref,'kakao',true),'unavailable')
 memberPhone='01012345678';delivery=null;fail=true
 assert.equal(await notifyConsent(id,ref),'unknown')
 assert.match(delivery,/발송 미확인/)
 assert.equal(await notifyConsent(id,ref),'already')
 assert.equal(sent.length,3)
 delete process.env.AUDE_RELAY_TOKEN
 assert.equal(await notifyConsent(id,ref,'kakao',true),'unavailable')
 console.log('PASS consent: verified recipients, pending documents, variables, fallback settings, duplicates, failures, no direct fallback')
})().catch(e=>{console.error(e);process.exitCode=1})
