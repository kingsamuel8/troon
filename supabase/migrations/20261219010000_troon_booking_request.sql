-- 예약 요청(상담 후 결제) 방식: 고객이 요청 → 관리자가 확인 후 결제 요청(페이앱 문자) 전송 → 고객 결제
alter table public.troon_bookings drop constraint if exists troon_bookings_status_check;
alter table public.troon_bookings add constraint troon_bookings_status_check
  check (status in ('requested','pending_payment','paid','failed','cancel_requested','cancelled'));
alter table public.troon_bookings add column if not exists phone text;
alter table public.troon_bookings add column if not exists pay_url text;
alter table public.troon_bookings add column if not exists pay_requested_at timestamptz;

-- 결제 요청을 보낸 예약은 24시간 동안 자리를 잡아 둔다 (바로 결제는 30분)
create or replace function public.troon_seats_left(dep uuid) returns int
language sql stable security definer set search_path = public as $$
  select greatest(d.seats - coalesce((
    select sum(b.party_size) from public.troon_bookings b
    where b.departure_id = d.id
      and (b.status in ('paid','cancel_requested')
           or (b.status = 'pending_payment' and b.pay_requested_at is null and b.created_at > now() - interval '30 minutes')
           or (b.status = 'pending_payment' and b.pay_requested_at > now() - interval '24 hours'))
  ),0), 0)::int
  from public.troon_tour_departures d where d.id = dep;
$$;

create or replace function public.troon_admin_set_booking(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.troon_is_admin() then raise exception 'admin only'; end if;
  if p_status not in ('requested','pending_payment','paid','failed','cancel_requested','cancelled') then raise exception 'bad status'; end if;
  update public.troon_bookings set status = p_status where id = p_id;
end $$;

-- 서버 전용 설정값 (예: 텔레그램 알림 받을 대화방 번호). 화면에서는 읽을 수 없다.
create table if not exists public.troon_settings (
  key text primary key,
  value text,
  updated_at timestamptz not null default now()
);
alter table public.troon_settings enable row level security;
revoke all on public.troon_settings from anon, authenticated;
