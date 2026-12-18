-- 예시 상품 (대표 확정 전 자리 표시용). 실제 상품이 정해지면 지우고 새로 넣는다.
insert into public.tours (slug,title,subtitle,region,nights,days,summary,description,includes,excludes,itinerary,price_krw,min_party,max_party,is_published,sort,image_url)
values
('example-scotland','[예시] 스코틀랜드 링크스 투어','골프의 고향에서 트룬 코치와 함께','스코틀랜드',6,8,
 '링크스 명문 코스 4라운드와 트룬 코치 동행 코칭.',
 '상품 내용은 예시입니다. 대표 확정 후 실제 코스·일정·가격으로 바뀝니다.',
 array['명문 링크스 4라운드 그린피','5성급 호텔 6박 (2인 1실)','트룬 코치 동행 코칭','전 일정 전용 차량'],
 array['국제선 항공권','개인 경비','1인실 추가 요금'],
 '[{"day":"1일차","text":"출국, 에든버러 도착"},{"day":"2~7일차","text":"링크스 4라운드, 코칭, 자유 일정"},{"day":"8일차","text":"귀국"}]',
 15000000,2,8,true,1,'/images/walkerhill-hero.jpg'),
('example-jeju','[예시] 제주 프라이빗 골프 리트릿','2박3일 멤버 전용 소규모 투어','제주',2,3,
 '제주 명문 코스 2라운드와 트랙맨 진단, 리커버리 프로그램.',
 '상품 내용은 예시입니다. 대표 확정 후 실제 코스·일정·가격으로 바뀝니다.',
 array['명문 코스 2라운드 그린피·카트비','리조트 2박 (2인 1실)','트랙맨 스윙 진단과 리포트','조식 2회·만찬 1회'],
 array['항공권','캐디피','개인 경비'],
 '[{"day":"1일차","text":"제주 도착, 트랙맨 진단, 웰컴 디너"},{"day":"2일차","text":"18홀 필드 레슨"},{"day":"3일차","text":"18홀 라운드, 리포트 상담, 귀가"}]',
 2500000,2,4,true,2,'/images/community-a-hero.jpg')
on conflict (slug) do nothing;

insert into public.tour_departures (tour_id,start_date,end_date,seats)
select id, d::date, (d + (days-1) * interval '1 day')::date, 8
from public.tours, (values ('2027-04-12'::date),('2027-05-17'::date)) v(d)
where slug in ('example-scotland','example-jeju')
  and not exists (select 1 from public.tour_departures x where x.tour_id = tours.id);
