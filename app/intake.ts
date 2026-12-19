export const notices={
 counseling:'현재 개인상담 예약이 모두 마감되었습니다. 새로운 상담 일정이 마련되는 대로 접수를 재개하겠습니다.',
 assessment:'현재 심리검사 예약이 모두 마감되었습니다. 새로운 검사 일정이 마련되는 대로 접수를 재개하겠습니다.',
 both:'개인상담과 심리검사 모두 예약이 마감되었습니다.\n새로운 일정이 마련되는 대로 접수를 재개하겠습니다.'
}
export type Intake={counselingOpen:boolean;assessmentOpen:boolean;counseling:string;assessment:string;both:string}
export const unavailable:Intake={counselingOpen:false,assessmentOpen:false,counseling:'접수 상태를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.',assessment:'접수 상태를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.',both:'접수 상태를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.'}
export function notice(s:Intake,k:'assessment'|'counseling'|'both'){
 return s[k]||notices[k]
}
export function closed(s:Intake){
 return !s.counselingOpen&&!s.assessmentOpen?'전체 접수 마감':!s.counselingOpen?'개인상담 마감':!s.assessmentOpen?'심리검사 마감':''
}
