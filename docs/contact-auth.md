# 아우데 가입 인증

운영 환경에서 필요한 방식만 활성화하고 다시 배포한다. 키와 인증번호는 저장소, 로그, 화면 캡처에 남기지 않는다. 서버 전용 환경 변수를 사용한다.

## 이메일

Resend에서 발신 도메인 DNS 인증을 마친 뒤 RESEND_API_KEY와 AUDE_EMAIL_FROM(표시 이름 없이 발신 이메일 주소만)을 설정한다. AUDE_EMAIL_ENABLED=true로 활성화한다.

## 카카오 알림톡

카카오 비즈니스 채널 승인과 솔라피 채널 연결 후 아래 문구를 보안 템플릿으로 신청한다. 실제 승인 여부는 카카오 심사에 따른다.

> [아우데] 계정 인증번호는 #{인증번호}입니다. 3분 안에 입력해 주세요. 본인이 요청하지 않았다면 이 메시지를 무시해 주세요.

SOLAPI_API_KEY, SOLAPI_API_SECRET, SOLAPI_PF_ID(솔라피 채널 프로필 ID), SOLAPI_AUTH_TEMPLATE_ID(승인된 템플릿 ID)를 설정하고 AUDE_KAKAO_ENABLED=true로 활성화한다. 발송 권한은 알림톡만 사용한다. SMS 대체 발송은 꺼져 있다. 기존 AUDE_SMS_ENABLED는 false로 유지한다.

## 동작 확인

관리자 세션이 없는 창에서 /account?mode=signup 접속 후 본인 연락처로 각각 가입, 로그아웃, 로그인, 비밀번호 재설정을 확인한다. 실제 발송에는 비용이 발생할 수 있다. 발송 접수와 최종 수신은 다르므로 솔라피와 Resend의 수신 결과를 따로 확인한다. 1분 이내 재요청, 24시간 내 동일 연락처 5건 및 전체 100건 초과는 제한된다. 인증번호는 3분간 유효하다.

휴대전화 번호는 두 방식 모두 필수다. 이메일 인증 계정의 전화번호는 연락용이며 로그인과 복구에는 인증한 이메일만 사용한다. 미인증 번호로는 계정을 병합하거나 기존 회원을 식별하지 않는다. 각 인증 방식으로 따로 가입하면 별도 계정이 생긴다. 자동 이메일 대체 발송은 하지 않는다.

로컬 검증 명령은 node tests/contact-auth.cjs 와 npx tsc --noEmit 이다.

## 고정 IP 중계 (AUDE Relay)
기존 이메일 인증과 직접 발송 설정은 그대로 유지한다. 운영 환경에 다음 서버 전용 환경 변수를 설정하고 새 배포를 진행한다.

- AUDE_RELAY_TOKEN: iwinv 서버의 /etc/aude-relay/token 값 (64자리 hex)
- AUDE_RELAY_SOLAPI_API_KEY, AUDE_RELAY_SOLAPI_API_SECRET: 고정 IP 49.247.132.19에 제한된 별도 솔라피 API 키
- AUDE_RELAY_ENABLED=true: 위 세 값이 준비된 후 중계 모드 활성화

중계 주소는 https://relay.audecounseling.com/v1/messages 로 고정되어 있다. 중계 모드에서는 별도 키로 서명한 요청만 중계 서버에 전송한다. 중계 장애 시 기존 직접 발송으로 재시도하지 않는다. 기존 SMS, 알림톡 활성화 플래그/발신번호/템플릿 설정은 그대로 적용된다. 알림톡 자동 대체 발송은 기존처럼 꺼져 있다. 키나 토큰은 저장소나 화면 캡처에 남기지 않는다. 실제 발송은 운영자가 본인 번호로 확인한다. 롤백하려면 AUDE_RELAY_ENABLED=false로 설정하고 재배포한다.

중계 라우팅 단위 테스트: node tests/relay-auth.cjs
