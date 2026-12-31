import {getOperations} from '../../../lib/operations'
import {admin} from '../../../lib/tat'
import {supabaseAdminRequest} from '../../../lib/supabase'
import {templates} from '../../../admin/alerts/templates'
import {usable,fields} from '../../../admin/alerts/fields'
import {relay} from '../../../lib/office-relay'
const json=(v:unknown,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store'}})
const fail=(error:string,status=400)=>json({error},status)
export async function GET(req:Request){
 if(!await admin())return fail('로그인이 필요합니다.',401)
 try{
 const path=new URL(req.url).searchParams.get('view')
 if(path==='templates'){
  const {rows,error}=await templates()
  return json({items:Array.from(rows.values()),error})
 }
 if(path==='members'){
 const [res,slots]=await Promise.all([supabaseAdminRequest('/rest/v1/aude_members?select=name,phone,case_no,linked_case,preview&withdrawn_at=is.null&order=created_at.desc&limit=1000'),getOperations(undefined,true).catch(()=>[])])
 if(!res.ok)throw Error()
 const members=await res.json()
 const schedule=new Map<string,string[]>()
 for(const {data} of slots){
  if(data.type!=='aude-appointment'||data.archived||data.status!=='예약'||!data.startAt||!data.clientId)continue
  const times=schedule.get(data.clientId)||[]
  times.push(data.startAt)
  schedule.set(data.clientId,times)
 }
 return json({members:members.map((m:{linked_case?:string})=>({...m,slots:m.linked_case?schedule.get(m.linked_case)?.sort()||[]:[]}))})
 }
 if(path!=='balance'&&path!=='history')return fail('잘못된 요청')
 const cursor=new URL(req.url).searchParams.get('cursor')||''
 if(cursor&&(path!=='history'||!/^[!-~]{1,1024}$/.test(cursor)))return fail('잘못된 페이지')
 const res=await relay(path,undefined,cursor)
 if(!res.ok)return fail(res.status===404?'고정 IP 서버 업데이트 필요':'조회 실패 · '+res.status,502)
 const d=await res.json()
 if(path==='balance'){
  const {balanceOnly,deposit}=d
  if(!Number.isFinite(balanceOnly)||!Number.isFinite(deposit))return fail('합산 잔액 조회 불가',502)
  return json({balance:Math.round(balanceOnly+deposit)})
 }
 return json({rows:d.rows,nextKey:d.nextKey})
 }catch{return fail('조회에 실패했습니다.',502)}
}
export async function POST(req:Request){
 if(!await admin()||req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('content-type')!=='application/json')return fail('접근 불가',403)
 try{
 const input=await req.json()
 if(new URL(req.url).searchParams.get('view')==='retry')return await retry(input)
 const {mode,to,values,id,text,fallback}=input
 if(typeof to!=='string'||!/^010\d{8}$/.test(to))return fail('휴대전화 번호를 확인해 주세요.')
 const base={to,from:'07045071330',customFields:{source:'office'}}
 const pfId='KA01PF261222015125790vWiYm6JMt6A'
 let msg:unknown
 if(mode==='ata'){
 const t=(await templates()).rows.get(id)
 if(!t||!usable(t))return fail('승인된 템플릿을 다시 선택해 주세요.')
 const variables:Record<string,string>={}
 for(const k of fields(t)){
 const v=values?.[k]
 if(typeof v!=='string'||!v.trim()||v.length>120||/[\r\n]/.test(v))return fail('입력 항목을 확인해 주세요.')
 variables['#{'+k+'}']=v.trim()
 }
 msg={...base,kakaoOptions:{pfId,templateId:t.templateId,variables,disableSms:fallback!==true}}
 }else{
 if(mode!=='sms'||typeof text!=='string'||!text.trim()||text.length>1000)return fail('내용을 확인해 주세요.')
 msg={...base,text}
 }
 const res=await relay('send',{messages:[msg]})
 if(res.status===429)return fail('중복 또는 과다 요청입니다. 발송 내역을 확인해 주세요.')
 if(!res.ok)return fail('접수 미확인 · '+res.status+' · 재시도 전 발송 내역을 확인해 주세요.',502)
 const d=await res.json()
 if(d.failedMessageList?.length)return fail('접수 실패 · '+d.failedMessageList[0].statusCode)
 if(!d.groupInfo?.groupId)throw Error()
 return json({accepted:true})
 }catch{return fail('접수 여부 미확인 · 재시도 전 발송 내역을 확인해 주세요.',502)}
}

async function retry({groupId,messageId}:{groupId:string;messageId:string}){
 if(typeof groupId!=='string'||typeof messageId!=='string'||!/^G[a-zA-Z0-9]{10,63}$/.test(groupId)||!/^M[a-zA-Z0-9]{10,63}$/.test(messageId))return fail('내역을 새로고침해 주세요.')
 const [group,original]=await Promise.all(['group','original'].map(path=>relay(path,undefined,groupId)))
 if(!group.ok||!original.ok)return fail('원본 조회 실패 · 중계 서버와 솔라피 내역을 확인해 주세요.')
 const g=await group.json(),list=await original.json()
 const messages=Object.values(list.messageList||{}) as {messageId:string;_id:string;groupId:string;replacement:boolean;statusCode:string;from:string;to:string;text:string;type:string;subject?:string;customFields?:{source?:string};kakaoOptions?:{pfId:string;templateId:string;buttons?:Record<string,string>[]}}[]
 const m=messages[0]
 if(messages.length!==1||g.groupId!==groupId||g.count?.total!==1||m.groupId!==groupId||(m.messageId||m._id)!==messageId||m.replacement||g.count.sentSuccess>0||g.count.sentReplacement>0)return fail('단일 발송 건만 재발송할 수 있어요.')
 const code=String(m.statusCode)
 if(!(g.status==='FAILED'&&(code==='2000'||/^[12]\d{3}$/.test(code))||g.status==='COMPLETE'&&/^3\d{3}$/.test(code)&&code!=='3000'&&g.count.sentFailed===1))return fail('처리 중이거나 재발송할 수 없는 건이에요. 솔라피 요청별 내역을 확인해 주세요.')
 if(m.from!=='07045071330'||!/^010\d{8}$/.test(m.to)||!m.text||/인증|OTP/i.test(m.text))return fail('원본 번호나 내용을 확인할 수 없어요.')
 const base={to:m.to,from:m.from,customFields:{source:'office',retryOf:messageId}}
 let message:unknown
 if(m.type==='ATA'){
  const k=m.kakaoOptions
  if(!k||k.pfId!=='KA01PF261222015125790vWiYm6JMt6A'||k.templateId==='KA01TP221027002252645FPwAcO9SguY')return fail('채널이나 템플릿을 확인해 주세요.')
  const t=(await templates()).rows.get(k.templateId)
  if(!t||t.status!=='APPROVED')return fail('승인된 원본 템플릿을 찾을 수 없어요.')
  const vars:Record<string,string>={}
  // Recover substitutions only if the complete rendered message and links match.
  function match(pattern:string,actual:string){
   if(!pattern||!actual||actual.includes('▩'))return false
   const parts=pattern.split(/(#\{[^}]+\})/g)
   let rest=actual
   for(let i=0;i<parts.length;i++){
    const key=parts[i]
    if(i%2&&!vars[key]){
     const end=i===parts.length-2&&!parts[i+1]?rest.length:rest.indexOf(parts[i+1])
     if(end<=0)return false
     vars[key]=rest.slice(0,end)
    }
    const value=i%2?vars[key]:key
    if(!rest.startsWith(value))return false
    rest=rest.slice(value.length)
   }
   return !rest
  }
  const buttons=t.buttons||[]
  if(!match(t.content,m.text)||buttons.length!==(k.buttons||[]).length||buttons.some((b,i)=>['linkMo','linkPc'].some(f=>{
   const url=b[f as 'linkMo'|'linkPc']
   return url&&!match(url,k.buttons?.[i]?.[f]||"")
  }))||fields(t).some(key=>!vars['#{'+key+'}']))return fail('원본 내용 또는 링크를 검증할 수 없어요. 솔라피에서 확인해 주세요.')
  message={...base,kakaoOptions:{pfId:k.pfId,templateId:k.templateId,variables:vars,disableSms:true}}
 }else if(['SMS','LMS'].includes(m.type)&&m.customFields?.source==='office')message={...base,text:m.text,type:m.type,subject:m.subject||undefined}
 else return fail('지원하지 않는 메시지예요.')
 const res=await relay('send',{messages:[message]})
 if(res.status===409)return fail('이미 재발송을 요청한 건이에요. 최신 내역을 확인해 주세요.')
 if(!res.ok)return fail('접수 여부 미확인 · 솔라피 내역을 확인해 주세요.')
 const data=await res.json()
 if(data.failedMessageList?.length||!data.groupInfo?.groupId||data.groupInfo.status==='FAILED')return fail('접수 실패 · 잔액과 발송 한도를 확인해 주세요.')
 return json({accepted:true})
}
