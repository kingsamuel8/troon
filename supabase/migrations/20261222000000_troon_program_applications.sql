-- 프로그램(겨울 캠프 4종) 신청 접수.
-- 누구나 로그인 없이 신청한다. 쓰기는 Edge Function troon-program-apply(service role)만 하고, 읽기·상태 변경은 관리자만 한다.
-- 같은 프로젝트의 camp_applications 는 LVC 캠프용 표라 쓰지 않는다.

create table if not exists public.troon_program_applications (
  id uuid primary key default gen_random_uuid(),
  application_no text unique not null default ('PG-' || to_char(now() at time zone 'Asia/Seoul','YYMMDD') || '-' || upper(substr(md5(gen_random_uuid()::text),1,5))),
  program text not null check (program in ('recovery-2d','recovery-3d','rebuild-7d','allback-2d')),
  name text not null check (char_length(name) between 1 and 60),
  phone text not null check (char_length(phone) between 8 and 20),
  email text check (char_length(email) <= 120),
  start_date date not null,
  alt_date date,
  party_size int not null check (party_size between 1 and 20),
  message text check (char_length(message) <= 1000),
  lang text not null default 'ko' check (lang in ('ko','en')),
  consent_at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new','contacted','confirmed','cancelled')),
  admin_memo text check (char_length(admin_memo) <= 1000),
  notified_at timestamptz,   -- 알림 메일을 보낸 시각 (비어 있으면 메일이 나가지 않은 것)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists troon_prog_app_created_idx on public.troon_program_applications(created_at desc);
create index if not exists troon_prog_app_phone_idx on public.troon_program_applications(phone, created_at desc);

-- 관리자 여부 (20261219000000_troon_admin.sql 과 같은 정의)
create or replace function public.troon_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.troon_members where id = auth.uid() and status = 'active' and tier = 'admin');
$$;
revoke execute on function public.troon_is_admin() from public, anon;
grant execute on function public.troon_is_admin() to authenticated;

alter table public.troon_program_applications enable row level security;
revoke all on public.troon_program_applications from anon, authenticated;
grant select on public.troon_program_applications to authenticated;
drop policy if exists troon_prog_app_admin_read on public.troon_program_applications;
create policy troon_prog_app_admin_read on public.troon_program_applications for select to authenticated
  using ((select public.troon_is_admin()));

create or replace function public.troon_admin_set_program_application(p_id uuid, p_status text, p_memo text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.troon_is_admin() then raise exception 'admin only'; end if;
  if p_status not in ('new','contacted','confirmed','cancelled') then raise exception 'bad status'; end if;
  update public.troon_program_applications
     set status = p_status, admin_memo = coalesce(p_memo, admin_memo), updated_at = now() where id = p_id;
  if not found then raise exception 'not found'; end if;
end $$;
revoke execute on function public.troon_admin_set_program_application(uuid,text,text) from public, anon;
grant execute on function public.troon_admin_set_program_application(uuid,text,text) to authenticated;
