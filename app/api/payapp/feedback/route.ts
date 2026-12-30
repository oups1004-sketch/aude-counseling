import {verifySignature,feedbackPayload} from '../../../lib/payapp-protocol'
import {rpc} from '../../../lib/payapp'
export const runtime='nodejs'
export const maxDuration=15
export async function POST(req:Request){
 const fail=(status:number)=>new Response('FAIL',{status,headers:{'Cache-Control':'no-store'}})
 try{
  if(!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length')||0)>8192)return fail(400)
  const body=Buffer.from(await req.arrayBuffer())
  if(body.length>8192)return fail(400)
  if(!verifySignature(body,req.headers.get('X-Aude-PayApp-Signature'),process.env.AUDE_PAYAPP_RELAY_TOKEN?.trim()))return fail(403)
  let event
  try{event=feedbackPayload(body)}catch{return fail(400)}
  await rpc('aude_payapp_feedback',event)
  return new Response('SUCCESS',{status:200,headers:{'Cache-Control':'no-store','Content-Type':'text/plain'}})
 }catch{return fail(503)}
}
