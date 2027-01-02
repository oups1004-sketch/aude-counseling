import {NextRequest,NextResponse} from 'next/server'
import {admin} from '../../../../lib/tat'
import {meetSettings,stateCookie,readMeetConnection,exchangeMeetCode} from '../../../../lib/google-meet'
export const runtime='nodejs'
export async function GET(request:NextRequest){
 let result='failed'
 try{
  if(!await admin())throw Error()
  const state=request.nextUrl.searchParams.get('state'),code=request.nextUrl.searchParams.get('code')
  const pending=JSON.parse(request.cookies.get(stateCookie)?.value||'null')
  if(!state||!code||!pending||state!==pending.state||!pending.verifier)throw Error()
  const connection=await readMeetConnection()
  if(!connection||connection.revision!==pending.revision)throw Error()
  await exchangeMeetCode(connection,code,pending.verifier)
  result='connected'
 }catch{/* Keep OAuth codes and credentials out of errors and logs. */}
 const response=NextResponse.redirect(meetSettings+'?result='+result,303)
 response.cookies.set(stateCookie,'',{httpOnly:true,secure:true,sameSite:'lax',path:'/',maxAge:0})
 response.headers.set('Cache-Control','no-store')
 response.headers.set('Referrer-Policy','no-referrer')
 return response
}
