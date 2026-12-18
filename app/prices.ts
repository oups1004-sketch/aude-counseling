export const singleAssessmentTests = [
  ["TCI", "60,000원"],
  ["MBTI", "60,000원"],
  ["NEO-PI", "60,000원"],
  ["MMPI-2", "60,000원"],
  ["SCT", "60,000원"],
  ["Strong", "60,000원"],
  ["U&I", "60,000원"],
  ["HTP", "60,000원"],
  ["KFD", "60,000원"],
  ["TAT", "90,000원"],
  ["Rorschach", "90,000원"],
] as const;

export const plans=[
 {id:'single',service:'단일 심리검사',title:'단일 심리검사',summary:'궁금한 영역에 맞춰 검사 한 가지를 집중적으로 살펴봅니다.'},
 {id:'basic',service:'심리검사 패키지',title:'기본 성격검사 3종',summary:'객관적 검사와 투사검사를 함께 활용해 기질과 성격, 정서적 특성을 종합적으로 살펴봅니다.'},
 {id:'custom',service:'맞춤형 검사',title:'개인 맞춤형 검사',summary:'현재의 어려움과 알아보고 싶은 내용을 바탕으로 상담자가 검사를 추천합니다.'}
] as const
export const packageFee=140000
export function selection(service:string,test:string){
 const plan=plans.find(p=>p.service===service)
 if(!plan)return null
 const item=singleAssessmentTests.find(([n])=>n===test)
 if(plan.id==='single'?!item:!!test)return null
 const names=item?[item[0]]:plan.id==='basic'?['MMPI-2','TCI','SCT']:[]
 const amount=item?Number(item[1].replace(/\D/g,'')):packageFee
 const minutes=item?40:80
 const label=[plan.title,...names,'해석상담 '+minutes+'분',amount.toLocaleString('ko-KR')+'원'].join(' · ')
 return {plan:plan.id,names,amount,minutes,label}
}
