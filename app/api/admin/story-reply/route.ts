import {admin,validId} from '../../../lib/tat'
import {supabaseAdminRequest as db} from '../../../lib/supabase'
import {contactValue} from '../../../account/contact'
const result=(message:string,status=400)=>Response.json({message},{status})
export async function POST(req:Request){
 if(!await admin()||req.headers.get('sec-fetch-site')==='cross-site')return result('로그인 필요',403)
 const {id,text}=await req.json()
 if(typeof id!=='string'||!id.startsWith('story:')||!validId(id.slice(6))||typeof text!=='string'||!text.trim()||text.length>12000)return result('답장을 확인해 주세요.')
 const env=process.env,from=contactValue('email',env.AUDE_EMAIL_FROM)
 if(!from||!env.RESEND_API_KEY||env.AUDE_EMAIL_ENABLED!=='true')return result('발신 이메일 설정이 필요합니다.')
 const [row]=await (await db('/rest/v1/story_submissions?select=data,purge_at&id=eq.'+id.slice(6))).json()
 const to=contactValue('email',row?.data?.email)
 if(!to||row.purge_at&&Date.parse(row.purge_at)<=Date.now()||row.data.replyStatus==='답장 완료')return result('답장 주소와 처리 상태를 확인해 주세요.')
 const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'story-'+id.slice(6)},body:JSON.stringify({from:'아우데 <'+from+'>',to:[to],subject:'보내주신 사연에 답장드립니다 · 아우데',text:text.trim()})})
 if(!r.ok||!(await r.json()).id)return result('전송 접수 실패 · 발송 내역을 확인해 주세요.')
 return result('발송 요청이 접수되었습니다.',200)
}
