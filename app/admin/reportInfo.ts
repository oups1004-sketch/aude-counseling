import type {AssessmentEntry} from '../lib/assessment-hub-model'
import {seoulDate,seoulLocal} from '../lib/operations-model'

export function ageOn(birth:string,date:string){
 if(!/^\d{4}-\d\d-\d\d$/.test(birth)||!date||birth>date)return ''
 const years=Number(date.slice(0,4))-Number(birth.slice(0,4))-Number(date.slice(5)<birth.slice(5))
 return '만 '+years+'세'
}
export function schedule(items:AssessmentEntry[]){
 const dates=Array.from(new Set(items.map(t=>t.interpretationDate).filter(Boolean))).sort()
 const planned=items.filter(t=>!t.interpretationDate&&t.scheduledAt).sort((a,b)=>a.scheduledAt.localeCompare(b.scheduledAt))[0]
 const done=items.every(t=>t.status==='해석 완료'||t.interpretationDate)
 const date=done&&items.every(t=>!!t.interpretationDate)&&dates.length===1?dates[0]:''
 const label=done?'해석 완료':planned?'해석 예정':'해석상담'
 const value=done?(date||(dates.length>1?'해석일 확인 필요':'날짜 미입력')):planned?(planned.appointmentId?seoulLocal(planned.scheduledAt).replace('T',' '):planned.scheduledDate||seoulDate(planned.scheduledAt)):'일정 미등록'
 return {date,label,value,done,planned}
}
