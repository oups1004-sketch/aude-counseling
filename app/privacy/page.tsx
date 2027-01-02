import type {Metadata} from 'next'
import PolicyPage,{PolicySection as Section} from '../PolicyPage'
import {Privacy} from '../Privacy'
import {contactEmail} from '../office-contact'

export const metadata:Metadata={
 title:'개인정보처리방침 | 아우데 심리상담센터',
 description:'아우데 심리상담센터의 개인정보 처리 목적, 보유기간, 정보주체의 권리 및 Google Meet 연동 안내.',
 alternates:{canonical:'https://www.audecounseling.com/privacy'}
}
export default function PrivacyPage(){
 return <PolicyPage kind="privacy">
  <p>아우데 심리상담센터(이하 센터)는 회원가입, 상담 및 심리검사, 사연 접수 등 서비스를 제공하기 위해 필요한 개인정보를 처리하며, 정보주체의 권리와 상담의 비밀을 보호합니다.</p>
  <Section title="1. 개인정보의 수집·이용 및 보유기간">
   <h3>회원가입 및 내 상담실</h3><Privacy scope="account"/>
   <h3>상담·심리검사 신청</h3><Privacy scope="application"/>
   <p>신청 사유와 심리 상태에 포함된 건강정보는 별도 필수 동의를 받아 신청 검토 및 상담·검사 준비에 이용합니다. 상담·검사·진료 경험 및 복약 정보는 별도 선택 동의에 따라 이용합니다. 미확정 신청의 보유기간은 접수일부터 최대 3개월이며 목적 달성 시 지체 없이 파기합니다.</p>
   <h3>사연 보내기</h3><Privacy scope="story"/>
   <h3>상담기록 및 결제 기록</h3>
   <p>상담의 연속성과 전문적인 서비스 제공에 필요한 상담기록은 기존 상담 동의서에 따라 상담 종결일부터 3년간 보관한 후 파기합니다. 심리검사 기록 등은 해당 서비스의 별도 안내와 동의에 따라 관리합니다. 결제 및 환불 확인에 필요한 거래정보는 수납 관리와 분쟁 해결을 위해 처리합니다. 관계 법령에 따라 보존이 필요한 정보는 해당 법정 기간 동안 별도로 보존합니다.</p>
  </Section>
  <Section title="2. 외부 서비스 이용 및 개인정보의 제공">
   <p>센터는 서비스 운영에 필요한 범위에서 다음 외부 서비스를 이용합니다. 각 서비스에는 기능 제공에 필요한 정보만 전달됩니다.</p>
   <ul><li>Vercel: 홈페이지 및 서버 실행 환경</li><li>Supabase: 회원 및 서비스 데이터 관리</li><li>솔라피: 휴대전화 인증, 문자 및 카카오 알림톡 발송</li><li>페이앱: 결제·취소·환불 처리</li><li>Google Meet: 비대면 상담 회의실 생성 및 이용</li></ul>
   <p>센터는 정보주체의 동의 또는 법령상 근거 없이 개인정보를 임의로 제3자에게 제공하지 않습니다. 생명과 안전에 중대한 위험이 있거나 법령상 신고·제공 의무가 있는 경우에는 필요한 범위에서 제공할 수 있습니다.</p>
  </Section>
  <Section title="3. Google Meet 연동 및 Google 사용자 데이터">
   <p>Google 계정 연결은 센터의 비대면 상담 회의실 생성을 위한 관리자 기능입니다. 일반 회원과 내담자는 아우데 서비스 이용을 위해 Google 계정을 연동할 필요가 없습니다.</p>
   <ul>
    <li>요청 권한: <code>https://www.googleapis.com/auth/meetings.space.created</code> (앱에서 생성한 회의실 관리). Google API를 통해 상담용 회의실과 접속 링크를 생성합니다.</li>
    <li>처리 정보: OAuth 인증 토큰 및 생성된 회의실의 접속 링크와 설정 정보. 회의실 생성 요청에는 내담자의 이름, 연락처, 상담 내용 및 예약 세부 정보를 전달하지 않습니다.</li>
    <li>이용 목적: 비대면 상담 접속 링크 생성 및 제공에 한정하며, Google 사용자 데이터를 광고, 판매, AI 모델 학습에 이용하지 않습니다. Google API를 통한 기능 제공에 필요한 경우를 제외하고 해당 데이터를 외부에 이전하지 않습니다.</li>
    <li>보안 및 보유: OAuth 연결 정보는 접근이 제한된 서버에 암호화하여 저장하고, 연결 유지에 필요한 동안 사용합니다. 회의실 링크는 상담 일정 관리에 사용합니다.</li>
    <li>철회 및 삭제: <a href="https://myaccount.google.com/connections">Google 계정의 타사 연결 관리</a>에서 권한을 철회할 수 있으며, 센터에 연결 정보 삭제를 요청할 수 있습니다.</li>
   </ul>
   <p>센터는 비공개 회의실 생성 시 자동 녹화·기록 기능을 사용하지 않도록 설정합니다. 실제 Meet 이용 시 Google이 처리하는 정보에는 <a href="https://policies.google.com/privacy?hl=ko">Google 개인정보처리방침</a>도 적용됩니다.</p>
   <p>Google API에서 받은 정보의 이용 및 이전은 <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>의 제한적 사용 요건(Limited Use requirements)을 준수합니다.</p>
  </Section>
  <Section title="4. 파기 및 안전한 관리">
   <p>보유기간이 끝났거나 처리 목적을 달성한 정보는 법령상 보존 의무가 있는 경우를 제외하고 지체 없이 파기합니다. 전자 기록은 복구할 수 없는 방법으로 삭제하며, 개인정보에 대한 접근 권한을 제한하고 인증과 보호조치를 적용합니다. 로그인 유지 및 보안을 위해 필요한 쿠키를 사용할 수 있습니다.</p>
  </Section>
  <Section title="5. 정보주체의 권리 및 문의">
   <p>개인정보 열람, 정정, 삭제, 처리정지 및 동의 철회를 요청할 수 있습니다. 회원 탈퇴 및 개인정보 관련 요청은 <a href={'mailto:'+contactEmail}>{contactEmail}</a>로 접수해 주세요. 본인 확인 후 관계 법령에 따라 처리합니다.</p>
   <p>개인정보 관련 문의 담당: 아우데 심리상담센터 · 대표 노재인 · 전화 070-4507-1330.</p>
  </Section>
  <Section title="6. 개인정보처리방침 변경">
   <p>방침이 변경되는 경우 이 페이지를 통해 변경 내용을 안내합니다.</p>
  </Section>
 </PolicyPage>
}
