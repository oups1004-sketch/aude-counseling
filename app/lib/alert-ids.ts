export const alerts = {
  reminder: { name: '예약 하루 전 안내', id: 'KA01TP261227062655499xT42MnMjbRY' },
  rescheduled: { name: '예약일 변경 안내', id: 'KA01TP261227062435768Z4B5cUYehDB' },
  results: { name: '심리검사 결과 자료 발송 안내', id: 'KA01TP261227062327815fpomjgebkNd' },
  confirmed: { name: '예약 확정 안내', id: 'KA01TP261227062151390p3lKm3hFg5U' },
  received: { name: '신청 접수 안내', id: 'KA01TP261227062032331qkS0Je0w4dd' },
  testsSent: { name: '심리검사 발송 완료 안내', id: 'KA01TP261227061716683M6XEJTVcfNF' },
  welcome: { name: '회원가입 환영', id: 'KA01TP261227061429292QdQWrrT9nvu' },
  cancelled: { name: '예약 취소 안내', id: 'KA01TP261227055901855eutoABjyQYS' },
  consent: { name: '첫 회기 상담 동의서 작성요청', id: 'KA01TP261229234721143ZHAJskppE5w' },
  otp: { name: '인증번호', id: 'KA01TP221027002252645FPwAcO9SguY' },
} as const

export const alertList = Object.values(alerts)
export function ordered<T extends {templateId:string}>(items:T[]){
  const ranks = new Map<string,number>(alertList.map((v,i)=>[v.id,i]))
  return [...items].sort((a,b)=>(ranks.get(a.templateId)??99)-(ranks.get(b.templateId)??99))
}
