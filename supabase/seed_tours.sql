-- 멤버 전용 투어 상품: 후지산 쓰루가만 명문 골프 & 미시마 도큐 천연온천 호텔
-- 가격·구성은 2027 봄판(캐디피 포함) 기준. 대표 확인 전 초안.

insert into public.troon_tours (slug,title,subtitle,region,nights,days,summary,description,includes,excludes,itinerary,price_krw,min_party,max_party,image_url,gallery,courses,hotel,notes,cancel_policy,is_published,sort)
values
('fuji-2n3d',
 '후지산 쓰루가만 명문 골프 2박3일',
 '시즈오카 명문 코스 36홀 & 미시마 도큐 천연온천 호텔',
 '일본 시즈오카', 2, 3,
 '그랜드 필즈 CC와 후가쿠 CC에서 36홀. 매주 금요일 출발, 대한항공 김포–하네다 직항.',
 '후지산과 쓰루가만을 함께 내려다보는 시즈오카의 프라이빗 명문 코스에서 라운드하고, 신칸센 미시마역 앞 도큐 호텔의 지상 60m 스카이 천연온천에서 쉬는 멤버 전용 투어입니다. 겨울에도 난류 덕분에 서울보다 따뜻해 사계절 라운드하기 좋습니다.',
 array['대한항공 김포–하네다 왕복 항공권과 유류할증료','후지산 미시마 도큐 호텔 2박 (2인 1실), 조식','골프 36홀 그린피·카트비·캐디피','전 일정 전용 차량과 가이드','여행자보험'],
 array['중식·석식','개인 경비','1인실 추가 요금'],
 '[{"day":"1일차 (금)","text":"김포공항 출발 KE2109 15:50 → 하네다 17:50 도착, 전용 차량으로 미시마 도큐 호텔 이동, 체크인 후 자유 시간"},{"day":"2일차 (토)","text":"호텔 조식 후 그랜드 필즈 CC 18홀, 호텔 온천과 자유 시간"},{"day":"3일차 (일)","text":"체크아웃 후 후가쿠 CC 18홀, 하네다 출발 KE2104 19:50 → 김포 22:25 도착"}]',
 2990000, 2, 8,
 '/images/tours/fuji/grand-fields-aerial.jpg',
 array['/images/tours/fuji/fuji-view-green.jpg','/images/tours/fuji/grand-fields-green.jpg','/images/tours/fuji/clubhouse-aerial.jpg','/images/tours/fuji/japanese-garden.jpg','/images/tours/fuji/pond-hole.jpg','/images/tours/fuji/bay-view-fairway.jpg'],
 '[{"name":"그랜드 필즈 CC","en":"Grand Fields Country Club","spec":"18홀 · 7,267야드 · 파72","text":"아사미 카츠이치 설계. 후지산과 쓰루가만을 일본 정원의 차경(借景) 기법으로 코스에 담았고, 봄에는 벚꽃 1만 그루가 핍니다."},{"name":"후가쿠 CC","en":"Fugaku Country Club","spec":"18홀 · 7,879야드 · 파72","text":"750년 된 고목을 비롯해 25만 그루의 나무와 후지산 전망이 어우러진 코스입니다."}]',
 '{"name":"후지산 미시마 도큐 호텔","text":"신칸센 미시마역과 붙어 있는 호텔. 지상 60m 최상층 스카이 천연온천과 노천탕에서 후지산을 바라봅니다. 2인 1실 트윈."}',
 array['그랜드 필즈 CC는 18홀 1회만 가능하며, 18홀을 더 치려면 주중 10만원, 주말 15만원이 추가됩니다.','1인실은 1박에 주중 10만원, 주말 12만원이 추가됩니다.','일본 연휴와 다른 출발일은 투어비가 달라질 수 있습니다.','현지 사정에 따라 골프장이나 호텔이 같은 등급으로 바뀌거나 일정이 바뀔 수 있습니다.','천재지변이나 우천으로 골프장이 문을 닫으면 플레이 비용을 돌려드리거나 고텐바 쇼핑으로 대체합니다.'],
 array['출발 30일 전까지: 투어비의 10%','29~10일 전: 30%','9~4일 전: 50%','3일 전부터: 100%','항공권 발권 후에는 항공사 규정에 따른 수수료가 따로 붙습니다.'],
 true, 1),
('fuji-3n4d',
 '후지산 쓰루가만 명문 골프 3박4일',
 '시즈오카 명문 코스 54홀 & 미시마 도큐 천연온천 호텔',
 '일본 시즈오카', 3, 4,
 '가와나 호텔 후지 코스, 그랜드 필즈 CC, 후가쿠 CC에서 54홀. 매주 목·금요일 출발, 대한항공 직항.',
 '세계 100대 코스로 꼽히는 가와나 호텔 후지 코스를 더한 3박4일 일정입니다. 태평양 절벽 위의 가와나, 차경의 미학을 담은 그랜드 필즈, 후지산을 정면으로 보는 후가쿠까지 시즈오카 명문 세 곳을 돕니다.',
 array['대한항공 김포–하네다 왕복 항공권과 유류할증료','후지산 미시마 도큐 호텔 3박 (2인 1실), 조식','골프 54홀 그린피·카트비·캐디피','전 일정 전용 차량과 가이드','여행자보험'],
 array['중식·석식','개인 경비','1인실 추가 요금'],
 '[{"day":"1일차","text":"김포공항 출발 KE2109 15:50 → 하네다 17:50 도착, 전용 차량으로 미시마 도큐 호텔 이동, 체크인 후 자유 시간"},{"day":"2일차","text":"호텔 조식 후 가와나 호텔 후지 코스 18홀, 호텔 온천과 자유 시간"},{"day":"3일차","text":"호텔 조식 후 그랜드 필즈 CC 18홀, 호텔 온천과 자유 시간"},{"day":"4일차","text":"체크아웃 후 후가쿠 CC 18홀, 하네다 출발 KE2104 19:50 → 김포 22:25 도착"}]',
 3990000, 2, 8,
 '/images/tours/fuji/fuji-view-green.jpg',
 array['/images/tours/fuji/grand-fields-aerial.jpg','/images/tours/fuji/bay-view-fairway.jpg','/images/tours/fuji/clubhouse.jpg','/images/tours/fuji/garden-terrace.jpg','/images/tours/fuji/japanese-garden.jpg','/images/tours/fuji/grand-fields-green.jpg'],
 '[{"name":"가와나 호텔 후지 코스","en":"Kawana Hotel Golf Course, Fuji Course","spec":"18홀 · 6,701야드 · 파72","text":"세계 100대 코스. 태평양 해안 절벽 위에서 바다와 후지산을 함께 보며 치는, 일본의 페블비치로 불리는 코스입니다."},{"name":"그랜드 필즈 CC","en":"Grand Fields Country Club","spec":"18홀 · 7,267야드 · 파72","text":"아사미 카츠이치 설계. 후지산과 쓰루가만을 일본 정원의 차경(借景) 기법으로 코스에 담았고, 봄에는 벚꽃 1만 그루가 핍니다."},{"name":"후가쿠 CC","en":"Fugaku Country Club","spec":"18홀 · 7,879야드 · 파72","text":"750년 된 고목을 비롯해 25만 그루의 나무와 후지산 전망이 어우러진 코스입니다."}]',
 '{"name":"후지산 미시마 도큐 호텔","text":"신칸센 미시마역과 붙어 있는 호텔. 지상 60m 최상층 스카이 천연온천과 노천탕에서 후지산을 바라봅니다. 2인 1실 트윈."}',
 array['그랜드 필즈 CC는 18홀 1회만 가능하며, 18홀을 더 치려면 주중 10만원, 주말 15만원이 추가됩니다.','1인실은 1박에 주중 10만원, 주말 12만원이 추가됩니다.','일본 연휴와 다른 출발일은 투어비가 달라질 수 있습니다.','현지 사정에 따라 골프장이나 호텔이 같은 등급으로 바뀌거나 일정이 바뀔 수 있습니다.','천재지변이나 우천으로 골프장이 문을 닫으면 플레이 비용을 돌려드리거나 고텐바 쇼핑으로 대체합니다.'],
 array['출발 30일 전까지: 투어비의 10%','29~10일 전: 30%','9~4일 전: 50%','3일 전부터: 100%','항공권 발권 후에는 항공사 규정에 따른 수수료가 따로 붙습니다.'],
 true, 2)
on conflict (slug) do nothing;

-- 출발일: 2027년 3~5월. 2박3일은 금요일, 3박4일은 목·금요일. 회당 8석.
insert into public.troon_tour_departures (tour_id, start_date, end_date, seats)
select t.id, d::date, (d + (t.days - 1) * interval '1 day')::date, 8
from public.troon_tours t
cross join generate_series('2027-03-01'::date, '2027-05-31'::date, interval '1 day') d
where ((t.slug = 'fuji-2n3d' and extract(isodow from d) = 5)
    or (t.slug = 'fuji-3n4d' and extract(isodow from d) in (4,5)))
  and not exists (select 1 from public.troon_tour_departures x where x.tour_id = t.id and x.start_date = d::date);
