import {createCipheriv,createDecipheriv,createHash,randomBytes,randomUUID} from 'node:crypto'
import {supabaseAdminRequest as db} from './supabase'

export const meetOrigin='https://www.audecounseling.com'
export const meetCallback=meetOrigin+'/api/admin/meet/callback'
export const meetScope='https://www.googleapis.com/auth/meetings.space.created'
export const meetSettings=meetOrigin+'/admin/meet'
export const stateCookie='__Host-aude-meet-oauth'
const path='/rest/v1/aude_meet_connection'
type Config={clientId:string;clientSecret:string;refreshToken?:string}
type Connection={config:Config;revision:string}

function key(){
 const secret=process.env.SUPABASE_SECRET_KEY
 if(!secret)throw Error('Google Meet 저장 설정을 확인해 주세요.')
 return createHash('sha256').update('aude-meet-config-v1\0'+secret).digest()
}
export function seal(config:Config){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(),iv)
 const data=Buffer.concat([cipher.update(JSON.stringify(config),'utf8'),cipher.final()])
 return [iv,cipher.getAuthTag(),data].map(v=>v.toString('base64url')).join('.')
}
export function unseal(value:string):Config{
 const [iv,tag,data]=value.split('.').map(v=>Buffer.from(v,'base64url'))
 const cipher=createDecipheriv('aes-256-gcm',key(),iv)
 cipher.setAuthTag(tag)
 return JSON.parse(Buffer.concat([cipher.update(data),cipher.final()]).toString('utf8'))
}
export async function readMeetConnection():Promise<Connection|undefined>{
 const response=await db(path+'?id=eq.default&select=encrypted_config,revision')
 const [row]=await response.json()
 if(row)return {config:unseal(row.encrypted_config),revision:row.revision}
}
export async function saveMeetConfig(clientId:string,clientSecret:string){
 if(!/^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId)||clientId.length>200||!clientSecret||clientSecret.length>500||/\s/.test(clientSecret))throw Error('Google Cloud에서 발급한 클라이언트 ID와 보안 비밀번호를 확인해 주세요.')
 await db(path+'?on_conflict=id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({id:'default',encrypted_config:seal({clientId,clientSecret}),revision:randomUUID(),updated_at:new Date().toISOString()})})
}
export async function saveMeetToken(connection:Connection,refreshToken:string){
 const r=await db(path+'?id=eq.default&revision=eq.'+connection.revision,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({encrypted_config:seal({...connection.config,refreshToken}),revision:randomUUID(),updated_at:new Date().toISOString()})})
 if(!(await r.json()).length)throw Error('연결 설정이 변경되었어요. 다시 연결해 주세요.')
}
export function meetRequestState(revision:string){
 const state=randomBytes(32).toString('base64url'),verifier=randomBytes(32).toString('base64url')
 return {state,verifier,revision}
}
export function meetAuthUrl(clientId:string,request:ReturnType<typeof meetRequestState>){
 const url=new URL('https://accounts.google.com/o/oauth2/v2/auth')
 url.search=new URLSearchParams({client_id:clientId,redirect_uri:meetCallback,response_type:'code',scope:meetScope,access_type:'offline',prompt:'consent select_account',state:request.state,code_challenge:createHash('sha256').update(request.verifier).digest('base64url'),code_challenge_method:'S256'}).toString()
 return url
}
async function token(config:Config,fields:Record<string,string>){
 const r=await fetch('https://oauth2.googleapis.com/token',{
  method:'POST',cache:'no-store',signal:AbortSignal.timeout(8000),headers:{'Content-Type':'application/x-www-form-urlencoded'},
  body:new URLSearchParams({client_id:config.clientId,client_secret:config.clientSecret,...fields})
 })
 if(!r.ok)throw Error('Google 계정 연결을 다시 확인해 주세요.')
 return await r.json() as {access_token?:string;refresh_token?:string;scope?:string}
}
export async function exchangeMeetCode(connection:Connection,code:string,verifier:string){
 const response=await token(connection.config,{code,code_verifier:verifier,redirect_uri:meetCallback,grant_type:'authorization_code'})
 if(!response.refresh_token||!response.scope?.split(' ').includes(meetScope))throw Error('Google Meet 생성 권한을 다시 승인해 주세요.')
 await saveMeetToken(connection,response.refresh_token)
}
export async function checkMeetConnection(){
 const c=await readMeetConnection()
 if(!c?.config.refreshToken)return {configured:!!c,connected:false}
 const result=await token(c.config,{refresh_token:c.config.refreshToken,grant_type:'refresh_token'})
 return {configured:true,connected:!!result.access_token}
}
export async function createMeetLink(){
 const connection=await readMeetConnection()
 if(!connection?.config.refreshToken)return undefined
 const result=await token(connection.config,{refresh_token:connection.config.refreshToken,grant_type:'refresh_token'})
 if(!result.access_token)throw Error('Google 계정 연결을 다시 확인해 주세요.')
 // No client name, email, appointment date, or counseling data is sent to Google.
 const response=await fetch('https://meet.googleapis.com/v2/spaces',{method:'POST',cache:'no-store',signal:AbortSignal.timeout(8000),headers:{Authorization:'Bearer '+result.access_token,'Content-Type':'application/json'},body:JSON.stringify({config:{accessType:'RESTRICTED',entryPointAccess:'ALL',artifactConfig:{recordingConfig:{autoRecordingGeneration:'OFF'},transcriptionConfig:{autoTranscriptionGeneration:'OFF'},smartNotesConfig:{autoSmartNotesGeneration:'OFF'}}}})})
 if(!response.ok)throw Error('Google Meet API 사용 설정과 계정 연결을 확인해 주세요.')
 const space=await response.json() as {meetingUri?:string;config?:{accessType?:string;artifactConfig?:{recordingConfig?:{autoRecordingGeneration?:string};transcriptionConfig?:{autoTranscriptionGeneration?:string};smartNotesConfig?:{autoSmartNotesGeneration?:string}}}}
 if(!space.meetingUri||!/^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(space.meetingUri)||space.config?.accessType!=='RESTRICTED')throw Error('비공개 Google Meet 링크를 확인하지 못했어요.')
 const artifacts=space.config.artifactConfig
 if([artifacts?.recordingConfig?.autoRecordingGeneration,artifacts?.transcriptionConfig?.autoTranscriptionGeneration,artifacts?.smartNotesConfig?.autoSmartNotesGeneration].includes('ON'))throw Error('자동 기록 설정을 확인해 주세요.')
 return space.meetingUri
}
