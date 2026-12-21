const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server')
for(const ext of ['.ts','.tsx'])require.extensions[ext]=(m,p)=>m._compile(ts.transpileModule(fs.readFileSync(p,'utf8'),{compilerOptions:{jsx:4,target:9,module:1,esModuleInterop:true}}).outputText,p)
require.extensions['.css']=()=>{}
const Region=require('../app/account/Region').default
for(const initial of [null,undefined,'','충북 청주시','세종시']){
 const html=renderToStaticMarkup(React.createElement(Region,{initial,field:'counseling:region'}))
 assert.ok(html.includes('value="'+(initial||'')+'"'))
}
console.log('region rendering passed')
const {Fields}=require('../app/forms/Fields'),{defaults}=require('../app/forms/model')
for(const key of ['counseling','assessment'])for(const region of [null,'충북 청주시']){
 const docs=['privacy',key].map(k=>defaults.find(d=>d.key===k))
 const html=renderToStaticMarkup(React.createElement('form',{},React.createElement(Fields,{docs,region,flow:true})))
 assert.ok(html.includes('name="'+key+':region"'))
}
console.log('both intake forms passed')
