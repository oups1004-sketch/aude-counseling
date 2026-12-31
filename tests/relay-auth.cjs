// Mock network; no cost and no real message sent.
const assert=require("node:assert/strict"), fs=require("node:fs"), ts=require("typescript");
const crypto=require("node:crypto");
const source=ts.transpileModule(fs.readFileSync("app/account/phone.ts","utf8"),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
const contactCode=ts.transpileModule(fs.readFileSync("app/account/contact.ts","utf8"),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
const contact={};new Function("exports",contactCode)(contact);
const ids={};
new Function("exports",ts.transpileModule(fs.readFileSync("app/lib/alert-ids.ts","utf8"),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText)(ids);
const base={SOLAPI_API_KEY:"old",SOLAPI_API_SECRET:"old-secret",SOLAPI_SENDER:"01000000000",SOLAPI_PF_ID:"pf",SOLAPI_AUTH_TEMPLATE_ID:"template",AUDE_KAKAO_ENABLED:"true",AUDE_SMS_ENABLED:"true",RESEND_API_KEY:"resend",AUDE_EMAIL_FROM:"contact@example.com",AUDE_EMAIL_ENABLED:"true"};
const ready={AUDE_RELAY_ENABLED:"true",AUDE_RELAY_TOKEN:"a".repeat(64),AUDE_RELAY_SOLAPI_API_KEY:"new",AUDE_RELAY_SOLAPI_API_SECRET:"new-secret"};
function load(env, fail=false){
  const calls=[],out={},tickets=new Map();
  const mocks={"../lib/alert-ids":ids,"../lib/supabase":{supabaseAdminRequest:async(path,opts)=>{
    const data=JSON.parse(opts.body);
    if(path.endsWith("/reserve_signup_code")){tickets.set(data.ticket,data.signature);return Response.json(true);}
    if(path.endsWith("/check_signup_code")){
      const match=tickets.get(data.ticket)===data.signature;
      if(match)tickets.delete(data.ticket);
      return Response.json(match);
    }
    throw Error("Unexpected database request");
  }},"../lib/tat":{sign:value=>crypto.createHmac("sha256","test-secret").update(value).digest("hex")},"./contact":contact};
  new Function("exports","require","process","fetch",source)(out,k=>mocks[k]||require(k),{env},async(url,opts)=>{
    calls.push({url,opts});
    if(fail==="rejected") return Response.json({groupInfo:{groupId:"id"},failedMessageList:[{statusCode:"test"}]});
    if(fail) return Response.json({}, {status:502});
    return Response.json(url.includes("resend")?{id:"email"}:{groupInfo:{groupId:"id"}});
  });
  return {out,calls};
}
(async()=>{
  const sms=load({...base,...ready,SOLAPI_SENDER:"070-4507-1330"});
  const fallback=load({...ready});
  assert.ok(await fallback.out.sendCode("sms","01012345678"));
  assert.equal(JSON.parse(fallback.calls[0].opts.body).messages[0].from,"07045071330");
  assert.equal(load({...base,AUDE_SMS_ENABLED:"false"}).out.signupChannels.sms,false);
  assert.equal(load({...base,SOLAPI_SENDER:"invalid"}).out.signupChannels.sms,false);
  const phone="01012345678";
  const smsTicket=await sms.out.sendCode("sms",phone);
  const msg=JSON.parse(sms.calls[0].opts.body).messages[0];
  assert.equal(msg.type,"SMS");
  assert.equal(msg.from,"07045071330");
  const grantSms=await sms.out.exchangeCode("sms",phone,smsTicket,msg.text.match(/[0-9]{6}/)[0],false);
  assert.ok(grantSms);
  assert.equal(await sms.out.consumeGrant("sms",phone,grantSms,false),true);
  assert.equal(await sms.out.consumeGrant("sms",phone,grantSms,false),false);
  assert.equal(await sms.out.sendCode("sms",phone,true),"");
  let d=load(base);
  const ticket=await d.out.sendCode("kakao","01012345678");
  assert.ok(ticket);
  const code=JSON.parse(d.calls[0].opts.body).messages[0].kakaoOptions.variables["#{인증번호}"];
  const wrong=code==="000000"?"111111":"000000";
  assert.equal(await d.out.verifyCode("kakao",ticket,"01012345678",wrong),false);
  assert.equal(await d.out.verifyCode("kakao",ticket,"01087654321",code),false);
  assert.equal(await d.out.verifyCode("kakao",ticket,"01012345678",code,true),false);
  assert.equal(await d.out.verifyCode("kakao",ticket,"01012345678",code),true);
  assert.equal(await d.out.verifyCode("kakao",ticket,"01012345678",code),false);
  assert.equal(d.calls.length,1);
  assert.equal(d.calls[0].url,"https://api.solapi.com/messages/v4/send-many/detail");
  assert.match(d.calls[0].opts.headers.Authorization,/apiKey=old,/);
  d=load({...base,...ready});
  for(const channel of ["kakao"]) assert.ok(await d.out.sendCode(channel,"01012345678"));
  for(const {url,opts} of d.calls){
    assert.equal(url,"https://relay.audecounseling.com/v1/messages");
    assert.equal(opts.headers["X-Aude-Relay-Token"],ready.AUDE_RELAY_TOKEN);
    assert.equal(opts.redirect,"error");
    const a=opts.headers.Authorization.match(/apiKey=new, date=(.*), salt=(.*), signature=(.*)$/);
    assert.ok(a);
    assert.equal(a[3],crypto.createHmac("sha256","new-secret").update(a[1]+a[2]).digest("hex"));
  }
  const ata=JSON.parse(d.calls[0].opts.body).messages[0];
  assert.equal(ata.kakaoOptions.disableSms,true);
  assert.equal(ata.to,"01012345678");
  assert.equal(ata.type,"ATA");
  assert.equal(ata.kakaoOptions.templateId,ids.alerts.otp.id);
  assert.match(ata.kakaoOptions.variables["#{인증번호}"],/^\d{6}$/);
  d=load({...base,...ready,AUDE_SMS_ENABLED:"false"});
  assert.deepEqual(d.out.channels,{sms:false,kakao:true,email:false});
  assert.equal(await d.out.sendCode("sms","01012345678"),"");
  assert.equal(await d.out.sendCode("email","x@example.com"),"");
  assert.equal(d.calls.length,0);
  d=load({...base,...ready,AUDE_RELAY_TOKEN:""});
  assert.equal(d.out.channels.sms,false);assert.equal(d.out.channels.kakao,false);
  assert.equal(await d.out.sendCode("sms","01012345678"),"");
  assert.equal(await d.out.sendCode("email","x@example.com"),"");
  assert.equal(d.calls.length,0);
  d=load({...base,...ready},true);
  assert.equal(await d.out.sendCode("kakao","01012345678"),"");
  assert.equal(d.calls.length,1);assert.match(d.calls[0].url,/relay/);
  d=load({...base,...ready},"rejected");
  assert.equal(await d.out.sendCode("kakao","01012345678"),"");
  assert.equal(d.calls.length,1);
  console.log("PASS relay routing, signing, email isolation, fail-closed and no direct fallback");
})().catch(e=>{console.error(e);process.exitCode=1});
