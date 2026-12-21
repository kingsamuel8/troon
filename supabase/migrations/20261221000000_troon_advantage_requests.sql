-- 트룬 어드밴티지 골프장 예약 요청 (승인 회원 전용)
-- 회원이 국가·골프장·날짜·인원·문의를 남기면, 아카데미가 골프장에 확인한 뒤 상태와 답변을 적는다.

create table if not exists public.troon_advantage_requests (
  id uuid primary key default gen_random_uuid(),
  request_no text unique not null default ('TA-' || to_char(now() at time zone 'Asia/Seoul','YYMMDD') || '-' || upper(substr(md5(gen_random_uuid()::text),1,4))),
  member_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  country text not null,
  region text,
  course text not null,
  play_date date not null,
  alt_date date,
  tee_time text not null default '상관없음' check (tee_time in ('이른 오전','오전','오후','상관없음')),
  players int not null check (players between 1 and 4),
  contact_phone text,
  message text check (char_length(message) <= 1000),
  status text not null default 'requested'
    check (status in ('requested','checking','confirmed','unavailable','cancelled')),
  admin_reply text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists troon_adv_req_member_idx on public.troon_advantage_requests(member_id, created_at desc);

-- 관리자 여부 (트룬 관리자 페이지와 같은 기준)
create or replace function public.troon_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.troon_members where id = auth.uid() and status = 'active' and tier = 'admin');
$$;
revoke execute on function public.troon_is_admin() from public, anon;
grant execute on function public.troon_is_admin() to authenticated;

alter table public.troon_advantage_requests enable row level security;

drop policy if exists troon_adv_req_insert on public.troon_advantage_requests;
create policy troon_adv_req_insert on public.troon_advantage_requests for insert to authenticated
  with check (member_id = (select auth.uid()) and public.troon_is_active_member()
              and status = 'requested' and play_date >= (now() at time zone 'Asia/Seoul')::date
              and (alt_date is null or alt_date >= (now() at time zone 'Asia/Seoul')::date));
drop policy if exists troon_adv_req_self_read on public.troon_advantage_requests;
create policy troon_adv_req_self_read on public.troon_advantage_requests for select to authenticated
  using (member_id = (select auth.uid()));
drop policy if exists troon_adv_req_admin_read on public.troon_advantage_requests;
create policy troon_adv_req_admin_read on public.troon_advantage_requests for select to authenticated
  using (public.troon_is_admin());

revoke all on public.troon_advantage_requests from anon, authenticated;
grant select on public.troon_advantage_requests to authenticated;
grant insert (country, region, course, play_date, alt_date, tee_time, players, contact_phone, message)
  on public.troon_advantage_requests to authenticated;

-- 회원 본인 취소 (아직 확정 전일 때만)
create or replace function public.troon_cancel_advantage_request(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.troon_advantage_requests set status = 'cancelled', updated_at = now()
   where id = p_id and member_id = auth.uid() and status in ('requested','checking');
  if not found then raise exception '취소할 수 없는 요청입니다'; end if;
end $$;

-- 관리자: 상태·답변
create or replace function public.troon_admin_set_advantage_request(p_id uuid, p_status text, p_reply text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.troon_is_admin() then raise exception 'admin only'; end if;
  if p_status not in ('requested','checking','confirmed','unavailable','cancelled') then raise exception 'bad status'; end if;
  update public.troon_advantage_requests set status = p_status, admin_reply = coalesce(p_reply, admin_reply), updated_at = now() where id = p_id;
end $$;

revoke execute on function public.troon_cancel_advantage_request(uuid) from public, anon;
revoke execute on function public.troon_admin_set_advantage_request(uuid,text,text) from public, anon;
grant execute on function public.troon_cancel_advantage_request(uuid) to authenticated;
grant execute on function public.troon_admin_set_advantage_request(uuid,text,text) to authenticated;

-- 관리자가 요청한 회원의 이름·연락처를 볼 수 있게
drop policy if exists troon_members_admin_read on public.troon_members;
create policy troon_members_admin_read on public.troon_members for select to authenticated using (public.troon_is_admin());
