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
