import {admin} from '../../../lib/tat'
import {supabaseAdminRequest as db} from '../../../lib/supabase'
export async function POST(req:Request){
 if(!await admin()||req.headers.get('sec-fetch-site')==='cross-site')return new Response(null,{status:403})
 const bytes=Buffer.from(await req.arrayBuffer())
 if(bytes.length>900000||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP')return new Response(null,{status:400})
 const bucket='aude-journal-covers'
 const list=await (await db('/storage/v1/bucket')).json()
 if(!list.some((b:{id:string})=>b.id===bucket))await db('/storage/v1/bucket',{method:'POST',body:JSON.stringify({id:bucket,name:bucket,public:true,allowed_mime_types:['image/webp'],file_size_limit:900000})})
 const path=bucket+'/'+crypto.randomUUID()+'.webp'
 await db('/storage/v1/object/'+path,{method:'POST',headers:{'Content-Type':'image/webp'},body:new Uint8Array(bytes)})
 return Response.json({url:process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'')+'/storage/v1/object/public/'+path})
}
