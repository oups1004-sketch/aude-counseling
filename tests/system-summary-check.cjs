const assert=require('node:assert/strict'),ts=require('typescript'),fs=require('node:fs')
require.extensions['.ts']=(m,p)=>m._compile(ts.transpileModule(fs.readFileSync(p,'utf8'),{compilerOptions:{target:9,module:1}}).outputText,p)
const {summarizeSystem}=require('../app/lib/system-summary.ts')
const now=Date.parse('2027-01-02T10:00:00Z')
const appt={type:'aude-appointment',status:'예약',startAt:'2027-01-02T10:10:00Z',duration:50}
const rows=[{...appt,meet:'https://meet.google.com/abc-defg-hij'},{...appt,meetPlanned:true},{...appt},{...appt,meetPlanned:false},{...appt,meetPlanned:true,status:'취소'},{...appt,meetPlanned:true,startAt:'2026-12-01T12:00:00Z'},{type:'aude-charge',amount:80000,payapp:{state:'requested'}},{type:'aude-charge',amount:20000,payapp:{state:'unknown'}},{type:'aude-charge',amount:30000,payapp:{state:'paid'}},{type:'aude-charge',archived:true,amount:90000,payapp:{state:'requested'}}].map(data=>({data}))
assert.deepEqual(summarizeSystem(rows,now),{pay:{pending:1,amount:80000,uncertain:1},meet:{planned:2,ready:1,missing:1,unknown:1,today:2}})
console.log('system-summary OK')
