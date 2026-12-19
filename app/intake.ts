export const notices={
 counseling:'현재 상담 가능 인원이 모두 차서 신규 개인상담 신청을 잠시 쉬어갑니다. 자리가 마련되면 다시 신청하실 수 있어요.',
 assessment:'현재 심리검사 예약이 모두 차서 신규 신청을 잠시 쉬어갑니다. 자리가 마련되면 다시 신청하실 수 있어요.',
 both:'현재 개인상담과 심리검사 예약이 모두 차 있어 신규 신청을 잠시 쉬어갑니다. 자리가 마련되는 대로 다시 접수를 시작하겠습니다.'
}
export type Intake={counselingOpen:boolean;assessmentOpen:boolean;counseling:string;assessment:string;both:string}
export const unavailable:Intake={counselingOpen:false,assessmentOpen:false,counseling:'접수 상태를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.',assessment:'접수 상태를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.',both:'접수 상태를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.'}
export function notice(s:Intake,k:'assessment'|'counseling'|'both'){
 return s[k]||notices[k]
}
export function closed(s:Intake){
 return !s.counselingOpen&&!s.assessmentOpen?'전체 접수 마감':!s.counselingOpen?'개인상담 마감':!s.assessmentOpen?'심리검사 마감':''
}
