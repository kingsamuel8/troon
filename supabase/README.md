# 멤버십 · 멤버 전용 골프 투어 서버 (Supabase)

troon.kr은 정적 사이트라 로그인·예약·결제 기록은 Supabase에 둔다.

## 처음 연결할 때
1. LVC Supabase 프로젝트(lvc)를 같이 쓴다 (대표 12/19). 트룬 표·함수·Edge Function은 모두 `troon_`/`troon-`로 시작해 LVC 데이터와 섞이지 않는다. 로그인 계정(auth)만 공유.
2. `migrations/20261218000000_members_tours.sql` 실행.
3. (선택) `seed_tours.sql`로 후지산 투어 2개 상품과 2027년 3~5월 출발일 넣기.
4. Edge Function 두 개 배포: `troon-tour-booking`(예약 만들고 페이앱 결제창 주소 받기, JWT 확인 켬), `troon-payapp-feedback`(페이앱 결제통보, JWT 확인 끔).
5. 결제는 젠핏엑스 페이앱. Supabase 대시보드 → Edge Functions → Secrets 에 `PAYAPP_USERID`(판매자 아이디), `PAYAPP_LINKKEY`(연동 KEY), `PAYAPP_LINKVAL`(연동 VALUE), `PAYAPP_REQUESTKEY`(결제 KEY)를 넣는다. 값은 페이앱 판매자 관리자 → 설정 → 연동정보에 있다. 없으면 예약 화면에 '결제 설정 준비 중'이 뜬다.
6. `/members/config.js`에 Supabase URL과 공개 키(publishable)를 넣는다.
7. Supabase Auth → URL Configuration에 Redirect URL `https://troon.kr/ko/members/**` 추가.

## 운영
- **회원 승인**: Table Editor → `troon_members` → `status`를 `active`로. (`pending` 승인 대기, `suspended` 정지)
- **투어 상품**: `troon_tours`에 행 추가, `is_published`를 true로. 출발일과 좌석은 `troon_tour_departures`.
- **예약 확인**: `troon_bookings` (`paid` 확정, `pending_payment`는 결제창에서 멈춘 건, 30분 뒤 좌석 계산에서 빠짐).
- **취소·환불**: 지금은 페이앱 판매자 관리자에서 직접 취소한다. 페이앱 취소 통보가 오면 예약이 자동으로 `cancelled`로 바뀐다.

## 프로그램 신청 접수
- 신청서 `/ko/apply/`, `/apply/` (`?program=recovery-2d|recovery-3d|rebuild-7d|allback-2d`로 미리 선택). 로그인 없이 받는다.
- `migrations/20261222000000_troon_program_applications.sql` 실행, Edge Function `troon-program-apply` 배포(JWT 확인 끔).
- 메일 알림: Secrets에 `TROON_SMTP_USER`(보내는 Gmail 주소), `TROON_SMTP_PASS`(그 계정의 Gmail 앱 비밀번호). 받는 주소는 함수의 `NOTIFY_TO`. 없으면 신청은 저장되고 메일만 안 나간다.
- 자동 삭제: `migrations/20261222010000_troon_program_applications_purge.sql` (pg_cron, 매일 04:10 KST). 마지막 상태·메모 변경 뒤 1년이 지난 신청을 지운다.
- 접수 확인: 관리자 페이지 '프로그램 신청' 탭 또는 `troon_program_applications` 표.

## 페이지
- `/ko/members/` 로그인·가입 신청 · `/ko/members/tours/` 투어 목록 · `/ko/members/tour/?t=슬러그` 상세·예약·결제
- `/ko/members/pay/success/`, `/ko/members/pay/fail/` 결제 결과 · `/ko/members/mypage/` 내 예약
- `config.js`가 비어 있으면 모든 멤버 페이지가 "준비 중" 화면을 보여 준다.
