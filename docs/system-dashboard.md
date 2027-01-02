# 시스템 현황
- 관리자 로그인 후 /admin/system. 화면에 들어가거나 새로고침할 때만 조회한다. Vercel 인스턴스별 캐시 TTL은 30~600초이며 중복 요청을 합친다.
- 결제 대기는 PayApp requested 상태이면서 미수납인 건수 및 금액이다. sending, unknown, review는 별도 확인 대상으로 집계한다.
- 회의는 예약 상태인 현재/미래 일정 중 Meet 링크가 있거나 meetPlanned가 true인 일정이다. 기존 일정의 링크가 없고 생성 여부를 기록하지 않은 경우 미분류한다. 상담, 해석상담, 투사검사 실시를 포함한다.
- SOLAPI는 기존 읽기 전용 balance 릴레이 응답에서 잔액과 예치금을 합산한다.
- 제로콜은 홈페이지에 공시한 번호를 표시하며 실제 착신 설정은 수동 확인이다.
- Supabase는 service_role 전용 aude_system_storage_usage RPC에서 DB 및 객체 저장 용량을 조회한다. AUDE_DB_LIMIT_BYTES / AUDE_STORAGE_LIMIT_BYTES에 실제 계약 한도(바이트)를 설정하면 비율을 표시한다. 한도가 없으면 용량만 표시한다.
- Vercel VERCEL_TOKEN, VERCEL_PROJECT_ID, 선택 VERCEL_TEAM_ID가 서버 환경에 설정되면 배포 내역을 조회한다.
- AUDE_METRICS_URL (https://relay.audecounseling.com 경로만 허용), AUDE_METRICS_TOKEN을 서버 환경에 설정하면 인증된 GET으로 실측 지표를 조회한다. 이 경로는 모니터링 전용이며 결제/문자 릴레이 경로와 독립되어야 한다. JSON 계약: cpu, memory, disk (각각 0~100 실측 비율), services (aude-relay, aude-payapp, caddy의 Boolean 실행 상태). 선택 vercelUsage 항목은 transfer, compute, requests 각각 {used, limit, unit}로 실제 계정 사용량 및 같은 단위의 한도를 반환한다. 무제한/한도 불명 시 limit 생략. 미연결 또는 실패 시 임의 값을 표시하지 않는다.
- 별도 cron이나 상시 API 폴링 없음. 계정 API 키는 브라우저로 전송하지 않는다.

- VERCEL_TOKEN 및 VERCEL_TEAM_ID가 있으면 Vercel FOCUS billing charges API로 이번 달 팀 단위 Fast Data Transfer, Fluid Active CPU, Edge Requests 사용량을 조회한다. 한도는 실제 계약과 ConsumedUnit이 일치할 때만 AUDE_VERCEL_TRANSFER_LIMIT / AUDE_VERCEL_CPU_LIMIT / AUDE_VERCEL_REQUEST_LIMIT에 설정한다. 미집계 항목은 표시하지 않는다.
- 서버 실측용 scripts/system-metrics.py는 운영 Linux 서버에서 비특권 전용 계정으로 실행할 수 있다. 인증 토큰 32자 이상을 환경 변수로 넣고 Caddy에 정확한 /metrics 경로만 localhost:8795로 프록시한 뒤 AUDE_METRICS_URL과 토큰을 Vercel 환경에 등록한다. 임의의 명령 실행이나 외부 주소 전달을 허용하지 않는다. 이 스크립트 설치 및 프록시 설정은 별도로 이루어져야 한다.


## 운영자 화면 (2027-01-02)
- 기본 화면의 네 카드는 결제, 화상 상담, 메시지, 대표전화다. 번호는 등록된 공개 번호이며 전화망 상태로 판단하지 않는다.
- 인프라는 응답 상태만 기본 표시한다. 세부 그래프는 접힌 상태에서도 위험 감지를 위해 기존 캐시를 거쳐 최초 접속/수동 갱신 시 한 번 조회한다. 90% 이상인 실측 지표와 확인된 서비스 중단은 상단에 바로 표시한다. 지표 미설정 및 조회 실패는 서비스 중단과 별개다.
- Supabase 운영 프로젝트 및 조직 조회 결과 Free 플랜, 단일 프로젝트임을 확인했다. 해당 프로젝트에 한해서 DB 500 MB, Storage 1 GB를 요금제 비교 기준으로 적용한다. 실사용량은 RPC로 읽고, 이 비교 기준은 실시간 구독 조회가 아니다. 요금제나 조직 프로젝트 구성이 바뀌면 AUDE_SUPABASE_PLAN=other로 기본 기준을 비활성화하고 실제 기준을 AUDE_DB_LIMIT_BYTES / AUDE_STORAGE_LIMIT_BYTES로 설정한다. 명시적인 환경변수 값이 우선한다. 참고: https://supabase.com/pricing
- Google Meet: 관리자 설정 > 시스템 현황 > 화상 상담 > 계정 연결. Cloud 프로젝트의 Meet API를 활성화하고 웹 OAuth 클라이언트의 승인된 리디렉션 URI를 https://www.audecounseling.com/api/admin/meet/callback 으로 설정한다. 외부 테스트 상태에서는 대표 계정을 테스트 사용자로 추가해야 하며 장기 운영 시 인증 유지 조건을 확인한다. 클라이언트 ID/보안 비밀번호는 관리자 화면에만 직접 입력하고 저장 후 대표 Google 계정으로 승인한다. 대화나 Git에는 비밀번호를 입력하지 않는다.
- 스마일서브: 운영 서버 SSH 관리자 접근이 필요하다. 현재 공개 /metrics 응답 404로 확인됨. 기존 scripts/system-metrics.py를 읽기 전용 모니터링 계정으로 설치하고 localhost:8795에 서비스 등록, 기존 Caddy 설정에 /metrics만 별도 프록시한다. 기존 설정 백업 후 caddy validate를 통과해야 reload한다. 토큰은 OS 권한 제한된 서비스 환경 파일에 보관하고 Vercel Production의 AUDE_METRICS_URL=https://relay.audecounseling.com/metrics 및 AUDE_METRICS_TOKEN에 동일한 값 등록. 인증 없는 외부 요청은 401, 인증된 요청은 CPU/RAM/디스크 및 서비스 상태의 JSON을 반환해야 한다. 기존 결제/문자 릴레이는 변경하지 않는다.
- Vercel: 해당 팀의 API 토큰 및 Team ID, Project ID가 필요하다. 토큰은 팀 범위를 최소화하고 Vercel Production 환경변수 VERCEL_TOKEN, VERCEL_TEAM_ID, VERCEL_PROJECT_ID로만 등록한다. 팀 청구 API 사용량 범위의 권한을 확인한다. 실제 요금제의 기준량과 API 단위가 확인된 경우에만 선택적 AUDE_VERCEL_*_LIMIT 값을 설정한다. 환경변수를 변경한 후 재배포하고 시스템 현황에서 새로고침한다.

## 연결 작업 순서
1. 운영 서버에 SSH 접속한 후 `sudo systemctl is-active aude-relay aude-payapp caddy`, `command -v python3`, `sudo systemctl show caddy -p FragmentPath`로 기존 서비스와 설치 환경을 확인한다. 키/비밀번호는 공유하지 않는다.
2. 저장소의 `scripts/system-metrics.py`와 `scripts/install-system-metrics.sh`를 같은 서버 디렉터리로 복사한 후 `sudo bash install-system-metrics.sh`를 실행한다. 이 스크립트는 신규 read-only systemd 서비스와 루프백 8795 포트만 설치한다. 토큰은 서버 내 권한 0600 파일에 생성하며 화면 출력하지 않는다. 로컬 무인증 401 및 인증된 실측 JSON을 자동 검증한다. 기존 Caddy/결제/문자 설정은 수정하지 않는다.
3. Caddy의 **기존** relay.audecounseling.com 사이트 블록 안에서 실제 라우팅 구성에 맞춰 정확한 `/metrics` GET 경로를 `127.0.0.1:8795`에 연결한다. `reverse_proxy /metrics 127.0.0.1:8795` 또는 기존 handle 분기 안에서 `handle /metrics { reverse_proxy 127.0.0.1:8795 }`를 사용하되 기존 catch-all 순서를 확인한다. 임의로 설정 전체를 덮어쓰지 말고 백업, validate, reload 및 기존 서비스 확인을 거친다.
4. Vercel Production의 `AUDE_METRICS_URL`에 https://relay.audecounseling.com/metrics 를, `AUDE_METRICS_TOKEN`에는 서버의 /etc/aude-metrics.env 값을 직접 입력한다. 토큰은 채팅이나 GitHub에 넣지 않는다.
5. Vercel 사용량은 별도의 팀 청구 API 토큰/팀 ID가 필요하다. 환경변수 등록 후 재배포한다. 운영 화면은 API 미설정, 인증 실패, 주소 오류를 서로 구분한다.
6. Google Meet 설정은 관리자에서 직접 OAuth Client ID/Secret을 저장하고 승인한다. 실제 저장된 설정 행이 없는 상태에서는 Google OAuth 토큰을 만들거나 테스트할 수 없다.
