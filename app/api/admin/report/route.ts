import {assessmentSources} from '../../../lib/assessment-hub'
import {admin,validId} from '../../../lib/tat'
import {supabaseAdminRequest as db} from '../../../lib/supabase'
import {slots} from '../../../lib/exam-order'
import {seal} from './seal'
const send=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
const table='/rest/v1/aude_report_drafts'
async function access(client:string,key:string){
 if(!validId(client)||!validId(key))return
 const [c]=await(await db('/rest/v1/counseling_requests?id=eq.'+client+'&select=items:data->assessments,managed:data->>adminManagedClient')).json()
 if(c?.managed!=='true')return
 const item=slots(c.items).find(r=>!r.deletedAt&&(r.orderId||r.id)===key)
 if(item)return item
 if((await assessmentSources(client)).entries.some(e=>e.source!=='slot'&&e.id===key&&!e.deletedAt))return {sourceRequest:''}
}
const path=(client:string,key:string)=>table+'?client_id=eq.'+client+'&report_key=eq.'+key
export async function GET(req:Request){
 if(!await admin())return send({},403)
 const q=new URL(req.url).searchParams,client=q.get('client')||'',key=q.get('key')||''
 const item=await access(client,key)
 if(!item)return send({},404)
 if(q.has('seal'))return send({seal})
 const [draft]=await(await db(path(client,key)+'&select=contents,version')).json()
 let purpose=''
 if(validId(item.sourceRequest||'')){
 const [r]=await(await db('/rest/v1/member_preview_items?id=eq.'+item.sourceRequest+'&select=answers:details->receipt->answers')).json().catch(()=>[])
 purpose=r?.answers?.['assessment:goal']?.[0]||r?.answers?.['assessment:reason']?.[0]||''
 }
 return send({purpose,...draft})
}
export async function POST(req:Request){
 if(!await admin()||req.headers.get('sec-fetch-site')==='cross-site')return send({},403)
 const {client,key,contents,version}=await req.json()
 if(!Number.isSafeInteger(version)||version<0||!contents||Array.isArray(contents)||typeof contents!=='object'||Object.values(contents).some(x=>typeof x!=='string')||JSON.stringify(contents).length>80000)return send({},400)
 if(!await access(client,key))return send({},404)
 try{
 const rows=await(await db(version?path(client,key)+'&version=eq.'+version:table,{method:version?'PATCH':'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({client_id:client,report_key:key,contents,version:version+1})})).json()
 return rows.length?send({version:version+1}):send({},409)
 }catch{return send({},409)}
}
