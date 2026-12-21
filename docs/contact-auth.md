# 아우데 가입 인증

운영 환경에서 필요한 방식만 활성화하고 다시 배포한다. 키와 인증번호는 저장소, 로그, 화면 캡처에 남기지 않는다. 서버 전용 환경 변수를 사용한다.

## 이메일

수신용 이메일만 필수 입력한다. 기존 이메일 회원은 기존 이메일과 비밀번호, 휴대전화 인증으로 동일 계정을 전환한다. 기존 비밀번호를 모르면 자동 전환할 수 없다.

## 문자
AUDE_SMS_ENABLED=true 및 SOLAPI_SENDER에 인증받은 발신번호를 설정한다.

## 카카오 알림톡

카카오 비즈니스 채널 승인과 솔라피 채널 연결 후 아래 문구를 보안 템플릿으로 신청한다. 실제 승인 여부는 카카오 심사에 따른다.

> [아우데] 계정 인증번호는 #{인증번호}입니다. 3분 안에 입력해 주세요. 본인이 요청하지 않았다면 이 메시지를 무시해 주세요.

SOLAPI_PF_ID, SOLAPI_AUTH_TEMPLATE_ID, AUDE_KAKAO_ENABLED=true를 승인 후 설정한다. 문자와 함께 활성화하면 알림톡을 기본 선택하고 솔라피 문자 대체 발송을 요청한다.

로컬 검증 명령은 node tests/contact-auth.cjs 와 npx tsc --noEmit 이다.

## 고정 IP 중계 (AUDE Relay)
운영 환경에 다음 서버 전용 환경 변수를 설정하고 새 배포를 진행한다.

- AUDE_RELAY_TOKEN: iwinv 서버의 /etc/aude-relay/token 값 (64자리 hex)
- AUDE_RELAY_SOLAPI_API_KEY, AUDE_RELAY_SOLAPI_API_SECRET: 고정 IP 49.247.132.19에 제한된 별도 솔라피 API 키
- AUDE_RELAY_ENABLED=true: 위 세 값이 준비된 후 중계 모드 활성화

중계 주소는 https://relay.audecounseling.com/v1/messages 로 고정되어 있다. 중계 모드에서는 별도 키로 서명한 요청만 중계 서버에 전송한다. 중계 장애 시 기존 직접 발송으로 재시도하지 않는다. 기존 SMS, 알림톡 활성화 플래그/발신번호/템플릿 설정은 그대로 적용된다. 키나 토큰은 저장소나 화면 캡처에 남기지 않는다. 실제 발송은 운영자가 본인 번호로 확인한다. 롤백하려면 AUDE_RELAY_ENABLED=false로 설정하고 재배포한다.

중계 라우팅 단위 테스트: node tests/relay-auth.cjs
