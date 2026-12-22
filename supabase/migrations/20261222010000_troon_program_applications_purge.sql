-- 프로그램 신청 개인정보 자동 삭제: 마지막 상담 기록(상태·메모 변경, 없으면 접수) 뒤 1년이 지나면 지운다. 매일 한국 시간 04:10.
create extension if not exists pg_cron;

create or replace function public.troon_purge_program_applications() returns void
language sql security definer set search_path = public as $$
  delete from public.troon_program_applications where updated_at < now() - interval '1 year';
$$;
revoke execute on function public.troon_purge_program_applications() from public, anon, authenticated;

select cron.schedule('troon-purge-program-applications', '10 19 * * *', 'select public.troon_purge_program_applications()');
