-- 트룬 관리자 페이지(/ko/members/admin/)용 권한.
-- troon_members.tier = 'admin' 인 계정만 전체 회원·예약·출발일을 보고 바꿀 수 있다.
-- 변경은 아래 함수로만 한다 (표에 직접 쓰는 권한은 주지 않는다: 일반 회원이 자기 상태를 못 바꾸게).

create or replace function public.troon_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.troon_members where id = auth.uid() and status = 'active' and tier = 'admin');
$$;
revoke execute on function public.troon_is_admin() from public, anon;
grant execute on function public.troon_is_admin() to authenticated;

drop policy if exists troon_members_admin_read on public.troon_members;
create policy troon_members_admin_read on public.troon_members for select to authenticated using (public.troon_is_admin());
drop policy if exists troon_tours_admin_read on public.troon_tours;
create policy troon_tours_admin_read on public.troon_tours for select to authenticated using (public.troon_is_admin());
drop policy if exists troon_bookings_admin_read on public.troon_bookings;
create policy troon_bookings_admin_read on public.troon_bookings for select to authenticated using (public.troon_is_admin());

-- 회원 승인·정지
create or replace function public.troon_admin_set_member(p_id uuid, p_status text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.troon_is_admin() then raise exception 'admin only'; end if;
  if p_status not in ('pending','active','suspended') then raise exception 'bad status'; end if;
  if p_id = auth.uid() and p_status <> 'active' then raise exception '자기 계정은 정지할 수 없습니다'; end if;
  update public.troon_members set status = p_status, admin_note = coalesce(p_note, admin_note) where id = p_id;
end $$;

-- 출발일 좌석·열기/닫기
create or replace function public.troon_admin_set_departure(p_id uuid, p_seats int, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.troon_is_admin() then raise exception 'admin only'; end if;
  if p_seats < 0 or p_status not in ('open','closed') then raise exception 'bad value'; end if;
  update public.troon_tour_departures set seats = p_seats, status = p_status where id = p_id;
end $$;

-- 예약 상태 (환불은 페이앱 관리자에서 하고, 여기서는 기록만 바꾼다)
create or replace function public.troon_admin_set_booking(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.troon_is_admin() then raise exception 'admin only'; end if;
  if p_status not in ('pending_payment','paid','failed','cancel_requested','cancelled') then raise exception 'bad status'; end if;
  update public.troon_bookings set status = p_status where id = p_id;
end $$;

revoke execute on function public.troon_admin_set_member(uuid,text,text) from public, anon;
revoke execute on function public.troon_admin_set_departure(uuid,int,text) from public, anon;
revoke execute on function public.troon_admin_set_booking(uuid,text) from public, anon;
grant execute on function public.troon_admin_set_member(uuid,text,text) to authenticated;
grant execute on function public.troon_admin_set_departure(uuid,int,text) to authenticated;
grant execute on function public.troon_admin_set_booking(uuid,text) to authenticated;
