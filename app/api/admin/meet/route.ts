import {NextResponse} from 'next/server'
import {admin,privateHeaders} from '../../../lib/tat'
import {meetOrigin,readMeetConnection,saveMeetConfig} from '../../../lib/google-meet'
export const runtime='nodejs'
export async function GET(){
 if(!await admin())return NextResponse.json({error:'관리자 로그인이 필요해요.'},{status:401,headers:privateHeaders})
 try{
  const connection=await readMeetConnection()
  return NextResponse.json({configured:!!connection,connected:!!connection?.config.refreshToken},{headers:privateHeaders})
 }catch{return NextResponse.json({error:'Google Meet 연결 정보를 확인하지 못했어요.'},{status:503,headers:privateHeaders})}
}
export async function POST(request:Request){
 if(!await admin()||request.headers.get('origin')!==meetOrigin)return new Response(null,{status:403,headers:privateHeaders})
 try{
  const body=await request.json()
  if(typeof body.clientId!=='string'||typeof body.clientSecret!=='string')throw Error()
  await saveMeetConfig(body.clientId.trim(),body.clientSecret.trim())
  return NextResponse.json({configured:true,connected:false},{headers:privateHeaders})
 }catch{return NextResponse.json({error:'Google Cloud에서 발급한 클라이언트 ID와 보안 비밀번호를 확인해 주세요.'},{status:400,headers:privateHeaders})}
}
