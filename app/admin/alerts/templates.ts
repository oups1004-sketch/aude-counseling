import {createHmac,randomUUID} from 'node:crypto'
const channel='KA01PF261222015125790vWiYm6JMt6A'
const otp='KA01TP221027002252645FPwAcO9SguY'
export const wanted=['인증번호','회원가입 환영','신청 접수 안내','예약 확정 안내','예약 하루 전 안내','예약일 변경 안내','예약 취소 안내','심리검사 발송 완료 안내','심리검사 결과 자료 발송 안내']
type Button={buttonName:string;buttonType:string;linkMo?:string;linkPc?:string;targetOut?:boolean}
export type Template={name:string;templateId:string;status:string;content:string;extra?:string;buttons?:Button[];variables?:{name:string}[];comments?:{content:string}[];channelId?:string;isDeleted?:boolean}
export async function templates(){
 const e=process.env, relay=e.AUDE_RELAY_ENABLED?.trim()==='true'
 const key=(relay?e.AUDE_RELAY_SOLAPI_API_KEY:e.SOLAPI_API_KEY)?.trim()
 const secret=(relay?e.AUDE_RELAY_SOLAPI_API_SECRET:e.SOLAPI_API_SECRET)?.trim()
 const token=e.AUDE_RELAY_TOKEN?.trim()
 const rows=new Map<string,Template>()
 if(!key||!secret||(relay&&!token))return {rows,error:'솔라피 연결 설정을 확인해 주세요.'}
 try{
 let next=''
 for(let i=0;i<10;i++){
 const date=new Date().toISOString(),salt=randomUUID()
 const signature=createHmac('sha256',secret).update(date+salt).digest('hex')
 const url=new URL(relay?'https://relay.audecounseling.com/v1/templates':'https://api.solapi.com/kakao/v2/templates/')
 url.searchParams.set('limit','20')
 if(next)url.searchParams.set('startKey',next)
 const res=await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(6500),headers:{Authorization:'HMAC-SHA256 apiKey='+key+', date='+date+', salt='+salt+', signature='+signature,...(relay&&token?{'X-Aude-Relay-Token':token}:{})}})
 if(!res.ok)return {rows,error:relay&&res.status===404?'고정 IP 서버에 템플릿 조회 경로가 없습니다. 서버 업데이트가 필요합니다.':'솔라피 조회 실패 ('+res.status+'). 연결과 조회 권한을 확인해 주세요.'}
 const data=await res.json()
 const list=data.templateList??data.templates
 if(!Array.isArray(list))throw Error()
 for(const t of list as Template[]){
 if(!t.isDeleted&&!/대화.*메시지|새 메시지|미확인 메시지/.test(t.name)&&(t.channelId===channel||t.templateId===otp)&&t.templateId&&t.name)rows.set(t.templateId,t)
 }
 if(!data.nextKey)return {rows,error:''}
 next=data.nextKey
 }
 return {rows,error:'조회 한도에 도달해 일부 결과만 표시합니다.'}
 }catch{return {rows,error:'조회가 완료되지 않았어요. 잠시 후 다시 조회해 주세요.'}}
}
