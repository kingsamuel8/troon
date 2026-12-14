/* 상품표와 시안용 예시 데이터.
   가격 출처: 올림픽 스포츠 칼리지 상품 구성과 가격 (상시 레슨 요금표 2026-12-14 확정).
   이름 뒤에 (예시)가 붙은 사람은 시안용 가상 인물이다. */
window.TGA = window.TGA || {};

/* 예약 상품. dur = 분, mem/non = 회원가/비회원가(원), place = 장소, lesson = 레슨권 종류 */
TGA.SERVICES = [
  { id: 'op30',  name: '원포인트 레슨 30분', dur: 30,  mem: 70000,   non: 100000,  place: '연습장', lesson: 'L30' },
  { id: 'reg50', name: '정규 레슨 50분',     dur: 50,  mem: 100000,  non: 150000,  place: '연습장', lesson: 'L50' },
  { id: 'grp2',  name: '소그룹 레슨 2:1 (팀당)', dur: 50, mem: 150000, non: 300000, place: '연습장' },
  { id: 'grp3',  name: '소그룹 레슨 3:1 (팀당)', dur: 50, mem: 200000, non: 400000, place: '연습장' },
  { id: 'grp4',  name: '소그룹 레슨 4:1 (팀당)', dur: 50, mem: 250000, non: 500000, place: '연습장' },
  { id: 'f9',    name: '필드 레슨 9홀',      dur: 150, mem: 300000,  non: 400000,  place: '올림픽 스포츠 칼리지 코스' },
  { id: 'f18',   name: '필드 레슨 18홀',     dur: 300, mem: 500000,  non: 700000,  place: '올림픽 스포츠 칼리지 코스' },
  { id: 'mri',   name: '슈퍼코치 스윙 MRI 90분', dur: 90, mem: 200000, non: 300000, place: '트랙맨 스튜디오', lesson: 'MRI' },
  { id: 'all100', name: '필드 끝장 레슨 올백 (1박2일)', dur: 240, fixed: '17:00', mem: 0, non: 0,
    place: '올림픽 스포츠 칼리지 코스', variants: [
      { id: 'a1', name: '2:1 · 9홀 · 1인', price: 710000 },
      { id: 'a2', name: '1:1 · 주중 18홀 · 프로 동반 없음', price: 1000000 },
      { id: 'a3', name: '1:1 · 주말 18홀 · 프로 동반', price: 1550000 }
    ] }
];

/* 회원권·패키지. grants = 레슨권 종류별 횟수, months = 유효 기간 */
TGA.PASSES = [
  { id: 'p8m',   name: '정규 레슨 8회 패키지 (회원)',   price: 580000,  grants: { L50: 8 },  months: 3,  memberOnly: true },
  { id: 'p8n',   name: '정규 레슨 8회 패키지 (비회원)', price: 1100000, grants: { L50: 8 },  months: 3 },
  { id: 'l50h',  name: '회원 장기 레슨 50분 6개월 48회', price: 4000000, grants: { L50: 48 }, months: 6,  memberOnly: true },
  { id: 'l50y',  name: '회원 장기 레슨 50분 1년 96회',   price: 7200000, grants: { L50: 96 }, months: 12, memberOnly: true },
  { id: 'l30h',  name: '회원 장기 레슨 30분 6개월 48회', price: 2800000, grants: { L30: 48 }, months: 6,  memberOnly: true },
  { id: 'l30y',  name: '회원 장기 레슨 30분 1년 96회',   price: 5000000, grants: { L30: 96 }, months: 12, memberOnly: true },
  { id: 'tm1',   name: '트룬 멤버십 1년 (1인)',          price: 1000000, grants: { L50: 2, MRI: 1 }, months: 12, makesMember: true }
];

TGA.LESSON_NAMES = { L30: '30분 레슨', L50: '50분 레슨', MRI: '스윙 MRI' };

/* 교육비(젠핏엑스) 비율 기본값. 계약서 별첨 3 확정 전 가정값이다. 나머지는 시설이용료(올림픽CC). */
TGA.DEFAULT_EDU_SHARE = 70;

TGA.CONSENTS = [
  { id: 'privacy', name: '개인정보 수집·이용 동의', required: true,
    text: '예약·수강 관리와 정산을 위해 이름, 연락처, 생년월일, 수강 기록을 수집합니다. 수강 종료 후 5년 보관합니다.' },
  { id: 'media', name: '레슨 사진·영상 촬영 동의', required: false,
    text: '레슨 중 스윙 사진·영상을 찍어 레슨과 피드백에 씁니다. 홍보에 쓸 때는 따로 묻습니다.' },
  { id: 'supercoach', name: '슈퍼코치 데이터 제공 동의', required: false,
    text: '스윙 MRI와 레슨 기록을 슈퍼코치(젠핏엑스 SUPER COACH)에 보내 분석합니다.' },
  { id: 'marketing', name: '프로그램 안내 수신 동의', required: false,
    text: '새 프로그램과 혜택 안내를 문자·카카오톡으로 받습니다.' }
];
/* 만 14세 미만은 보호자 동의를 따로 받는다 */
TGA.GUARDIAN_CONSENT = { id: 'guardian', name: '법정대리인(보호자) 동의', required: true,
  text: '만 14세 미만 회원의 개인정보 수집·이용과 수강에 보호자로서 동의합니다.' };

/* 시안용 예시 데이터를 만든다 (오늘 기준 날짜) */
TGA.seed = function () {
  const d = (off) => { const t = new Date(); t.setDate(t.getDate() + off); return TGA.ymd(t); };
  const week = { 1: ['09:00', '18:00'], 2: ['09:00', '18:00'], 3: ['13:00', '21:00'], 4: ['09:00', '18:00'], 5: ['09:00', '18:00'], 6: ['07:00', '15:00'] };
  return {
    v: 1,
    eduShare: TGA.DEFAULT_EDU_SHARE,
    pros: [
      { id: 'pr1', name: '손호석', title: '헤드 프로', avail: JSON.parse(JSON.stringify(week)) },
      { id: 'pr2', name: '김현명', title: '소속 프로', avail: { 1: ['10:00', '19:00'], 2: ['10:00', '19:00'], 4: ['10:00', '19:00'], 5: ['10:00', '19:00'], 6: ['06:00', '14:00'], 0: ['06:00', '14:00'] } },
      { id: 'pr3', name: '이서연 (예시)', title: '소속 프로', avail: { 2: ['12:00', '21:00'], 3: ['12:00', '21:00'], 4: ['12:00', '21:00'], 6: ['08:00', '17:00'], 0: ['08:00', '17:00'] } }
    ],
    members: [
      { id: 'm1', name: '김민준 (예시)', phone: '010-1234-5678', birth: '1972-04-11', member: true,  consents: { privacy: d(-20), media: d(-20), supercoach: d(-20) } },
      { id: 'm2', name: '박지은 (예시)', phone: '010-2345-6789', birth: '1985-09-02', member: false, consents: { privacy: d(-3) } },
      { id: 'm3', name: '최도윤 (예시)', phone: '010-3456-7890', birth: '2014-01-20', member: true,  consents: {} },
      { id: 'm4', name: '정하늘 (예시)', phone: '010-4567-8901', birth: '1968-12-30', member: true,  consents: { privacy: d(-40), media: d(-40) } }
    ],
    passes: [
      { id: 'ps1', memberId: 'm1', passId: 'l50h', start: d(-30), end: d(150), grants: { L50: 48 }, used: { L50: 9 } },
      { id: 'ps2', memberId: 'm4', passId: 'tm1',  start: d(-40), end: d(325), grants: { L50: 2, MRI: 1 }, used: { L50: 1, MRI: 0 } },
      { id: 'ps3', memberId: 'm3', passId: 'p8m',  start: d(-10), end: d(80), grants: { L50: 8 }, used: { L50: 2 } }
    ],
    bookings: [
      { id: 'b1', memberId: 'm1', proId: 'pr1', serviceId: 'reg50', date: d(0), time: '10:00', status: 'booked', usePass: 'ps1' },
      { id: 'b2', memberId: 'm2', proId: 'pr1', serviceId: 'mri',   date: d(0), time: '14:00', status: 'booked' },
      { id: 'b3', memberId: 'm4', proId: 'pr2', serviceId: 'f9',    date: d(1), time: '07:00', status: 'booked' },
      { id: 'b4', memberId: 'm3', proId: 'pr2', serviceId: 'reg50', date: d(2), time: '11:00', status: 'booked', usePass: 'ps3' },
      { id: 'b5', memberId: 'm1', proId: 'pr1', serviceId: 'reg50', date: d(-2), time: '10:00', status: 'done', usePass: 'ps1' },
      { id: 'b6', memberId: 'm2', proId: 'pr3', serviceId: 'op30',  date: d(-1), time: '13:00', status: 'done' }
    ],
    payments: [
      { id: 'y1', date: d(-30), memberId: 'm1', item: 'pass', refId: 'l50h', name: '회원 장기 레슨 50분 6개월 48회', amount: 4000000, method: '카드' },
      { id: 'y2', date: d(-40), memberId: 'm4', item: 'pass', refId: 'tm1',  name: '트룬 멤버십 1년 (1인)', amount: 1000000, method: '계좌이체' },
      { id: 'y3', date: d(-10), memberId: 'm3', item: 'pass', refId: 'p8m',  name: '정규 레슨 8회 패키지 (회원)', amount: 580000, method: '카드' },
      { id: 'y4', date: d(-1),  memberId: 'm2', item: 'booking', refId: 'b6', name: '원포인트 레슨 30분', amount: 100000, method: '카드' }
    ]
  };
};

TGA.ymd = function (t) {
  return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
};
