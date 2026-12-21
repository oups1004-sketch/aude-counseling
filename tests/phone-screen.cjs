const ts=require("typescript"),fs=require("fs"),assert=require("node:assert/strict");
const {renderToStaticMarkup}=require("react-dom/server"),{createElement}=require("react");
const mocks={"./actions":{}};
for(const name of ["contact.ts","phone-format.ts","PhoneField.tsx"]){
 const out=ts.transpileModule(fs.readFileSync("app/account/"+name,"utf8"),{fileName:name,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}});
 const exports=mocks["./"+name.split(".")[0]]={};
 new Function("exports","require",out.outputText)(exports,k=>mocks[k]||require(k));
}
const render=(kakao,props={})=>renderToStaticMarkup(createElement(mocks["./PhoneField"].default,{channels:{sms:true,kakao,email:false},preview:false,reset:false,...props}));
const sms=render(false);
assert.doesNotMatch(sms,/카카오|준비 중|type="radio"/);
assert.doesNotMatch(sms,/문자로 인증번호|otpCode|이메일 \(필수\)/);
assert.match(sms,/name="grant".*name="email".*<small id="deliveryHint">심리검사/);
assert.equal(render(true).match(/type="radio"/g).length,2);
for(const props of [{reset:true},{legacy:true}])assert.doesNotMatch(render(true,props),/name="email"/);
console.log("PASS SMS only, dual channels, delivery hint, reset and legacy screens");
