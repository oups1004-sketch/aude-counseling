import {NextResponse} from 'next/server'
import {admin,privateHeaders} from '../../../../lib/tat'
import {meetOrigin,meetSettings,stateCookie,readMeetConnection,meetRequestState,meetAuthUrl} from '../../../../lib/google-meet'
export const runtime='nodejs'
export async function POST(request:Request){
 if(!await admin()||request.headers.get('origin')!==meetOrigin)return new Response(null,{status:403,headers:privateHeaders})
 try{
  const connection=await readMeetConnection()
  if(!connection)throw Error()
  const pending=meetRequestState(connection.revision)
  const response=NextResponse.redirect(meetAuthUrl(connection.config.clientId,pending),303)
  response.cookies.set(stateCookie,JSON.stringify(pending),{httpOnly:true,secure:true,sameSite:'lax',path:'/',maxAge:600})
  response.headers.set('Cache-Control','no-store')
  response.headers.set('Referrer-Policy','no-referrer')
  return response
 }catch{return NextResponse.redirect(meetSettings+'?result=failed',303)}
}
