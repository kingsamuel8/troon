-- TROON 멤버십 (LVC Supabase 프로젝트를 같이 쓴다. 트룬 표·함수는 모두 troon_ 로 시작해 LVC 데이터와 나눈다.)
-- TROON 멤버십 · 멤버 전용 골프 투어 · 예약/결제
-- 회원 승인 방법: members 표에서 status 를 'active' 로 바꾸면 투어를 보고 예약할 수 있다.

create table if not exists public.troon_members (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text not null,
  phone text,
  status text not null default 'pending' check (status in ('pending','active','suspended')),
  tier text not null default 'member',
  admin_note text,
  created_at timestamptz not null default now(),
  approved_at timestamptz
);

create table if not exists public.troon_tours (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  subtitle text,
  region text,
  nights int,
  days int,
  summary text,
  description text,
  includes text[] not null default '{}',
  excludes text[] not null default '{}',
  itinerary jsonb not null default '[]'::jsonb,   -- [{"day":"1일차","text":"..."}]
  price_krw int not null check (price_krw > 0),  -- 1인 가격(원)
  min_party int not null default 1,
  max_party int not null default 4,
  image_url text,
  gallery text[] not null default '{}',          -- 사진 경로 목록
  courses jsonb not null default '[]'::jsonb,     -- [{"name":"","en":"","spec":"","text":""}]
  hotel jsonb,                                    -- {"name":"","text":""}
  notes text[] not null default '{}',             -- 비고 (추가 요금 등)
  cancel_policy text[] not null default '{}',     -- 취소 수수료 규정
  is_published boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.troon_tour_departures (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references public.troon_tours(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  seats int not null check (seats >= 0),
  status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz not null default now()
);

create table if not exists public.troon_bookings (
  id uuid primary key default gen_random_uuid(),
  order_id text unique not null,
  member_id uuid not null references auth.users(id) on delete restrict,
  tour_id uuid not null references public.troon_tours(id),
  departure_id uuid not null references public.troon_tour_departures(id),
  party_size int not null check (party_size > 0),
  amount_krw int not null check (amount_krw > 0),
  order_name text not null,
  note text,
  status text not null default 'pending_payment'
    check (status in ('pending_payment','paid','failed','cancel_requested','cancelled')),
  payment_key text,
  payment_method text,
  receipt_url text,
  paid_at timestamptz,
  payment_raw jsonb,
  created_at timestamptz not null default now()
);
create index if not exists troon_bookings_member_idx on public.troon_bookings(member_id);
create index if not exists troon_bookings_departure_idx on public.troon_bookings(departure_id);

-- 승인된 회원인지
create or replace function public.troon_is_active_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.troon_members where id = auth.uid() and status = 'active');
$$;

-- 출발일별 남은 자리 (결제 완료 + 30분 안의 결제 대기 건을 뺀다)
create or replace function public.troon_seats_left(dep uuid) returns int
language sql stable security definer set search_path = public as $$
  select greatest(d.seats - coalesce((
    select sum(b.party_size) from public.troon_bookings b
    where b.departure_id = d.id
      and (b.status in ('paid','cancel_requested')
           or (b.status = 'pending_payment' and b.created_at > now() - interval '30 minutes'))
  ),0), 0)::int
  from public.troon_tour_departures d where d.id = dep;
$$;
revoke execute on function public.troon_seats_left(uuid) from public, anon;
grant execute on function public.troon_seats_left(uuid) to authenticated, service_role;

-- 트룬 페이지에서 가입하면(메타데이터 app=troon) troon_members 행을 자동으로 만든다 (상태: 승인 대기)
create or replace function public.troon_handle_new_member() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.raw_user_meta_data->>'app','') <> 'troon' then return new; end if;  -- LVC 가입자는 건너뜀
  insert into public.troon_members(id, email, name, phone)
  values (new.id, new.email,
          coalesce(nullif(new.raw_user_meta_data->>'name',''), split_part(new.email,'@',1)),
          new.raw_user_meta_data->>'phone')
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists troon_on_auth_user_created on auth.users;
create trigger troon_on_auth_user_created after insert on auth.users
  for each row execute function public.troon_handle_new_member();

-- 승인 시각 기록
create or replace function public.troon_stamp_member_approval() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.status = 'active' and old.status is distinct from 'active' then new.approved_at := now(); end if;
  return new;
end $$;
drop trigger if exists troon_members_stamp_approval on public.troon_members;
create trigger troon_members_stamp_approval before update on public.troon_members
  for each row execute function public.troon_stamp_member_approval();

-- 권한 (RLS)
alter table public.troon_members enable row level security;
alter table public.troon_tours enable row level security;
alter table public.troon_tour_departures enable row level security;
alter table public.troon_bookings enable row level security;

drop policy if exists troon_members_self_read on public.troon_members;
create policy troon_members_self_read on public.troon_members for select to authenticated using (id = (select auth.uid()));
drop policy if exists troon_members_self_update on public.troon_members;
create policy troon_members_self_update on public.troon_members for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke insert, update, delete on public.troon_members from anon, authenticated;
revoke select on public.troon_members from anon;
grant select on public.troon_members to authenticated;
grant update (name, phone) on public.troon_members to authenticated;   -- 상태·등급은 본인이 못 바꾼다

drop policy if exists troon_tours_member_read on public.troon_tours;
create policy troon_tours_member_read on public.troon_tours for select to authenticated using (is_published and public.troon_is_active_member());
revoke all on public.troon_tours from anon;
revoke insert, update, delete on public.troon_tours from authenticated;
grant select on public.troon_tours to authenticated;

drop policy if exists troon_departures_member_read on public.troon_tour_departures;
create policy troon_departures_member_read on public.troon_tour_departures for select to authenticated using (public.troon_is_active_member());
revoke all on public.troon_tour_departures from anon;
revoke insert, update, delete on public.troon_tour_departures from authenticated;
grant select on public.troon_tour_departures to authenticated;

drop policy if exists troon_bookings_self_read on public.troon_bookings;
create policy troon_bookings_self_read on public.troon_bookings for select to authenticated using (member_id = (select auth.uid()));
revoke all on public.troon_bookings from anon;
revoke insert, update, delete on public.troon_bookings from authenticated;
grant select on public.troon_bookings to authenticated;
-- 예약 생성·결제 승인은 Edge Function(service role)만 한다.

-- 이미 계정이 있는 사람(LVC 회원 등)이 트룬 멤버를 신청할 때
create or replace function public.troon_apply(p_name text, p_phone text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  insert into public.troon_members(id, email, name, phone)
  select u.id, u.email, coalesce(nullif(trim(p_name),''), split_part(u.email,'@',1)), nullif(trim(p_phone),'')
  from auth.users u where u.id = auth.uid()
  on conflict (id) do nothing;
end $$;
revoke execute on function public.troon_apply(text,text) from public, anon;
grant execute on function public.troon_apply(text,text) to authenticated;
revoke execute on function public.troon_is_active_member() from public, anon;
grant execute on function public.troon_is_active_member() to authenticated, service_role;
revoke execute on function public.troon_handle_new_member() from public, anon, authenticated;
revoke execute on function public.troon_stamp_member_approval() from public, anon, authenticated;
