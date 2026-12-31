import {contactEmail} from './office-contact'
const notices={
 story:[
  ["수집 항목","사연 본문과 선택한 닉네임·연령대·성별·이메일"],
  ["민감정보","사연에 포함된 건강정보는 사연 검토와 각색을 위해 접수일부터 최대 1년간 보관하며, 목적이 달성되면 지체 없이 파기합니다."],
  ["이용 목적","사연 검토와 답변, 각색 및 외삼춘 상담소의 유튜브·인스타그램 콘텐츠 제작. 이메일은 답장에만 사용합니다."],
  ["보유 기간","원문과 연락처는 접수일부터 최대 1년간 보관하며 검토·답변·제작이 끝나면 지체 없이 파기합니다. 공개 동의 기록은 접수번호·동의 시각·안내문 버전만 별도로 최대 1년 보관합니다."],
  ["공개 범위","개인을 알아볼 수 있는 정보는 빼고 각색합니다. 게시된 콘텐츠는 원문 파기 후에도 남을 수 있습니다."],
  ["동의 거부","필수 동의를 거부하면 사연을 제출할 수 없습니다. 선택 항목은 비워도 됩니다."]
 ],
 account:[
  ["수집 항목","이름, 생년월일, 성별, 휴대전화 번호, 이메일(필수), 거주지역(필수 · 시·도 및 시·군·구), 비밀번호 해시, 인증·동의·로그인 기록"],
  ["이용 목적","지역별 상담 안내, 회원 관리와 로그인, 상담 관련 연락, 연락처 인증, 비밀번호 재설정, 내 상담실 이용, 심리검사 결과지 및 상담 자료 발송"],
  ["인증 발송","솔라피를 통해 문자 또는 카카오 알림톡으로 인증번호를 보냅니다. 알림톡 발송에 실패하면 문자로 발송될 수 있습니다."],
  ["보유 기간","계정 정보는 회원 탈퇴 시까지 보관합니다. 탈퇴 요청은 아래 이메일로 보내 주세요."],
  ["동의 거부","동의하지 않으면 회원가입이 어렵습니다."]
 ],
 application:[
  ["수집 항목","이름, 연락처, 이메일, 연령대, 직업, 신청 항목, 희망 일정 및 직접 작성한 신청 내용(결혼 상태(답변 유보 가능), 가족관계와 친밀도 포함)"],
  ["이용 목적","지역별 상담 안내, 대면상담 장소 협의, 필요 시 지역 지원기관 안내, 상담·심리검사 접수, 일정 조율, 신청 내용 확인 및 연락, 심리검사 결과지 및 상담 자료 발송"],
  ["보유 기간","미확정 신청은 접수일부터 최대 3개월간 보관하며 목적 달성 시 지체 없이 파기합니다. 예약이 확정되면 상담·검사 기록으로 관리할 항목과 보유기간을 별도로 안내하고 동의를 받습니다."],
  ["동의 거부","동의하지 않으면 신청이 어렵습니다."]
 ]
};
export type Scope=keyof typeof notices;
export function Privacy({scope}:{scope:Scope}){
 return <div className="privacyCopy">
  {notices[scope].map(([label,body])=><p key={label}><strong>{label}</strong><span>{body}</span></p>)}
  {scope!=="story"&&<p><strong>카카오톡 문의</strong><span>일정 조율과 일반 문의는 카카오톡 채널에서 받습니다. 상담 내용이나 검사 결과 등 민감한 정보는 채팅으로 보내지 마세요.</span></p>}
  {scope==="account"&&<p><strong>문의·철회</strong><span><a href={"mailto:"+contactEmail}>{contactEmail}</a></span></p>}
 </div>
}
export function Sensitive({story=false}:{story?:boolean}){
 if(story) return <label className="letterCheck"><input type="checkbox" required name="sensitiveConsent"/><span>민감정보 수집·이용 동의 (필수)<small>사연에 포함된 건강정보 · 검토 및 각색을 위해 최대 1년 보관</small></span></label>
 return <label className="sensitiveChoice"><input type="checkbox" required name="sensitiveConsent"/><span>건강정보 수집·이용 동의 (필수)<small>신청 사유와 심리 상태에 포함된 건강정보를 신청 검토 및 상담·검사 준비에 이용합니다. 미확정 신청은 접수일부터 최대 3개월간 보관하며 목적 달성 시 지체 없이 파기합니다. 예약이 확정되면 상담·검사 기록으로 관리할 항목과 보유기간을 별도로 안내하고 동의를 받습니다. · 동의하지 않으면 제출할 수 없습니다.</small></span></label>
}
