// Student discounts were retired; old endpoints must never expose certificates or write records.
const fs=require('node:fs'),ts=require('typescript'),assert=require('node:assert/strict');
const api={},prices={};
function load(file,out){
 new Function('exports','require','fetch',ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(out,()=>{throw Error('Unexpected dependency')},()=>{throw Error('Unexpected network access')});
}
load('app/api/admin/student-verification/route.ts',api);
load('app/prices.ts',prices);
(async()=>{
 const f=new FormData();f.set('clientId','11111111-1111-4111-8111-111111111111');f.set('kind','대학생');f.set('file',new File(['%PDF-test'],'test.pdf'));
 for(const headers of [{},{cookie:'aude_admin_token=test'}]){
  const download=await api.GET(new Request('https://test.invalid?clientId=test',{headers}));
  assert.equal(download.status,410);assert.equal(await download.text(),'');
  const upload=await api.POST(new Request('https://test.invalid',{method:'POST',body:f,headers}));
  assert.equal(upload.status,410);assert.equal(await upload.text(),'');
 }
 assert.equal(prices.selection('단일 심리검사','TCI').amount,60000);
 assert.equal(prices.selection('심리검사 패키지','').amount,140000);
 assert.equal(fs.existsSync('app/lib/student-verification.ts'),false);
 console.log('PASS: retired certificate endpoint blocks all uploads/downloads; current assessment fees preserved');
})().catch(e=>{console.error(e);process.exitCode=1});
