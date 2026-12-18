# 멤버십 · 멤버 전용 골프 투어 서버 (Supabase)

troon.kr은 정적 사이트라 로그인·예약·결제 기록은 Supabase에 둔다.

## 처음 연결할 때
1. LVC Supabase 프로젝트(lvc)를 같이 쓴다 (대표 12/19). 트룬 표·함수·Edge Function은 모두 `troon_`/`troon-`로 시작해 LVC 데이터와 섞이지 않는다. 로그인 계정(auth)만 공유.
2. `migrations/20261218000000_members_tours.sql` 실행.
3. (선택) `seed_tours.sql`로 후지산 투어 2개 상품과 2027년 3~5월 출발일 넣기.
4. Edge Function 두 개 배포: `troon-tour-booking`, `troon-payment-confirm` (JWT 확인 켬).
5. 결제 비밀키: 지금은 비밀값이 없으면 토스 공개 문서용 테스트 키로 동작한다(실제 돈 안 나감). 오픈 때 Supabase 대시보드 → Edge Functions → Secrets 에 `TOSS_SECRET_KEY` = 가맹 계약 후 받은 live_gsk_... 키를 넣는다.
6. `/members/config.js`에 Supabase URL과 공개 키(anon/publishable)를 넣는다. 오픈 때 토스 클라이언트 키도 실제 키로 바꾼다.
7. Supabase Auth → URL Configuration에 Redirect URL `https://troon.kr/ko/members/**` 추가.

## 운영
- **회원 승인**: Table Editor → `troon_members` → `status`를 `active`로. (`pending` 승인 대기, `suspended` 정지)
- **투어 상품**: `troon_tours`에 행 추가, `is_published`를 true로. 출발일과 좌석은 `troon_tour_departures`.
- **예약 확인**: `troon_bookings` (`paid` 확정, `pending_payment`는 결제창에서 멈춘 건, 30분 뒤 좌석 계산에서 빠짐).
- **취소·환불**: 지금은 토스페이먼츠 상점관리자에서 직접 취소하고 `troon_bookings.status`를 `cancelled`로 바꾼다.

## 페이지
- `/ko/members/` 로그인·가입 신청 · `/ko/members/tours/` 투어 목록 · `/ko/members/tour/?t=슬러그` 상세·예약·결제
- `/ko/members/pay/success/`, `/ko/members/pay/fail/` 결제 결과 · `/ko/members/mypage/` 내 예약
- `config.js`가 비어 있으면 모든 멤버 페이지가 "준비 중" 화면을 보여 준다.
