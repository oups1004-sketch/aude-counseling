import {admin,validId,privateHeaders,error} from '../../../lib/tat'
import {getOperation} from '../../../lib/operations'
import {cancelPayment,inspectPayment,requestPayment,payappHealth} from '../../../lib/payapp'
export const runtime='nodejs'
export const maxDuration=30
const response=(data:object,status=200)=>Response.json(data,{status,headers:privateHeaders})
export async function GET(req:Request){
 if(!await admin())return response({error:'관리자 로그인이 필요합니다.'},401)
 try{
  const id=new URL(req.url).searchParams.get('charge')
  if(!id)return response(await payappHealth())
  if(!validId(id))return response({error:'결제 항목을 확인해 주세요.'},400)
  const row=await getOperation(id)
  if(row.data.type!=='aude-charge')return response({error:'결제 항목을 확인해 주세요.'},400)
  return response(await inspectPayment(row))
 }catch(e){return response({error:error(e)},400)}
}
export async function POST(req:Request){
 if(!await admin()||req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('origin')!==new URL(req.url).origin)return response({error:'관리자 로그인이 필요합니다.'},403)
 try{
  const {id,version,confirmed,action,amount,intent,meta}=await req.json()
  if(typeof id!=='string'||!validId(id)||!Number.isInteger(version)||confirmed!==true)return response({error:'결제 요청을 확인해 주세요.'},400)
  if(action!==undefined)return response({row:await cancelPayment(id,version,action,amount,intent,meta)})
  return response({row:await requestPayment(id,version)})
 }catch(e){return response({error:error(e)},400)}
}
