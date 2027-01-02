const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript')
function load(path,imports={}){
 const exports={}
 new Function('exports','require',ts.transpile(fs.readFileSync(path,'utf8'),{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}))(exports,k=>imports[k]||require(k))
 return exports
}
async function main(){
 process.env.SUPABASE_SECRET_KEY='stub-secret-not-a-real-key'
 let row,apiCalls=0,meetMode='ok'
 const db=async(url,init={})=>{
  if(init.method==='POST'){row=JSON.parse(init.body);return Response.json([])}
  if(init.method==='PATCH'){
   if(!url.includes('revision=eq.'+row.revision))return Response.json([])
   row={...row,...JSON.parse(init.body)}
   return Response.json([row])
  }
  return Response.json(row?[row]:[])
 }
 const meet=load('app/lib/google-meet.ts',{'./supabase':{supabaseAdminRequest:db}})
 assert.equal(await meet.createMeetLink(),undefined)
 await meet.saveMeetConfig('dummy.apps.googleusercontent.com','fixture-only')
 const connection=await meet.readMeetConnection()
 assert.equal(connection.config.clientSecret,'fixture-only')
 assert(!row.encrypted_config.includes('fixture-only'))
 const [iv,tag,data]=row.encrypted_config.split('.')
 assert.throws(()=>meet.unseal([iv,Buffer.alloc(16).toString('base64url'),data].join('.')))
 const pending=meet.meetRequestState(connection.revision),url=meet.meetAuthUrl(connection.config.clientId,pending)
 assert.equal(url.searchParams.get('scope'),meet.meetScope)
 assert.equal(url.searchParams.get('access_type'),'offline')
 assert.equal(url.searchParams.get('state'),pending.state)
 assert.equal(url.searchParams.get('code_challenge_method'),'S256')
 assert.equal(await meet.createMeetLink(),undefined)
 const originalFetch=global.fetch
 global.fetch=async(url,opts)=>{
   apiCalls++
   if(url==='https://oauth2.googleapis.com/token'){
    assert.equal(opts.body.get('client_secret'),'fixture-only')
    if(opts.body.get('grant_type')==='authorization_code'){
      assert.equal(opts.body.get('code_verifier'),pending.verifier)
      return Response.json({refresh_token:'mock-refresh',scope:meet.meetScope})
    }
    assert.equal(opts.body.get('refresh_token'),'mock-refresh')
    return Response.json({access_token:'mock-access'})
   }
   assert.equal(url,'https://meet.googleapis.com/v2/spaces')
   assert.equal(opts.headers.Authorization,'Bearer mock-access')
   const payload=JSON.parse(opts.body)
   assert.equal(payload.config.accessType,'RESTRICTED')
   assert.equal(payload.config.artifactConfig.recordingConfig.autoRecordingGeneration,'OFF')
   assert.equal(payload.config.artifactConfig.transcriptionConfig.autoTranscriptionGeneration,'OFF')
   assert.equal(payload.config.artifactConfig.smartNotesConfig.autoSmartNotesGeneration,'OFF')
   assert.deepEqual(Object.keys(payload),['config'])
   if(meetMode==='forbidden')return Response.json({}, {status:403})
   return Response.json({meetingUri:meetMode==='malformed'?'https://example.com/abc-defg-hij':'https://meet.google.com/abc-defg-hij',config:{accessType:meetMode==='open'?'OPEN':'RESTRICTED'}})
 }
 try{
  await meet.exchangeMeetCode(connection,'mock-code',pending.verifier)
  assert.equal((await meet.readMeetConnection()).config.refreshToken,'mock-refresh')
  await assert.rejects(()=>meet.saveMeetToken(connection,'stale'))
  assert(!row.encrypted_config.includes('mock-refresh'))
  assert.equal(await meet.createMeetLink(),'https://meet.google.com/abc-defg-hij')
  for(meetMode of ['open','malformed','forbidden'])await assert.rejects(()=>meet.createMeetLink())
  assert.equal(apiCalls,9)
 }finally{global.fetch=originalFetch}
 console.log('Meet auth, encrypted storage, restricted meeting creation & failures passed')
 // Test real appointment orchestration with all external requests mocked.
 const operations=load('app/lib/operations-model.ts')
 let created=0,updated=0,dbMode='ok',createMode='ok',notices=0
 let current
 const op=(type,fields,id)=>({type,version:0,creationNonce:id,creationSignature:'stub',...fields})
 const save=load('app/lib/appointment-save.ts',{
  './google-meet':{createMeetLink:async()=>{created++;if(createMode==='error')throw Error('fake error');return createMode==='missing'?undefined:'https://meet.google.com/abc-defg-hij'}},
  './operations-model':operations,
  './operations':{
   newOperation:op,trustedOperation:()=>true,getOperation:async()=>current,
   updateOperation:async(row,data)=>{updated++;return {...row,data:{...data,version:row.data.version+1}}}
  },
  './supabase':{supabaseAdminRequest:async(url,init)=>{
    if(url.includes('save_aude_appointment')){
      if(dbMode==='error')throw Error('fake db fail')
      const body=JSON.parse(init.body)
      current={id:body.appointment_id,data:body.appointment_data}
      return Response.json({appointment:current,charge:{id:body.charge_id,data:body.charge_data}})
    }
    if(url.includes('aude_first_consent'))return Response.json(null)
    return Response.json([])
  }},
  '../forms/model':{defaults:[]},
  '../forms/delivery':{notify:async()=>{notices++;return true},notifyConsent:async()=>true}
 })
 const fields={status:'예약',kind:'개인상담',amount:80000,startAt:'2099-01-01T00:00:00Z',duration:60,clientId:'test',title:'상담 일정'}
 const id='00000000-0000-4000-8000-000000000000'
 const run=(f=fields,on=true)=>save.saveAppointment(f,id,undefined,undefined,false,undefined,on)
 const result=await run()
 assert.equal(result.data.meet,'https://meet.google.com/abc-defg-hij')
 assert.equal(result.linkedCharge.data.amount,80000)
 assert.equal(updated,1)
 await run({...fields,meet:'https://meet.google.com/xyz-abcd-efg'})
 await run(fields,false)
 await run({...fields,status:'취소'})
 assert.equal(created,1)
 dbMode='error';await assert.rejects(()=>run());assert.equal(created,1)
 dbMode='ok';createMode='error';assert.equal((await run()).meetWarning,true)
 createMode='missing';assert.equal((await run()).meetWarning,true)
 assert.equal(updated,1)
 assert.equal(notices,0)
 console.log('Appointment save success, manual links, opt-out, cancellation, database and Meet failures passed')
}
main().catch(e=>{console.error(e);process.exitCode=1})
