begin;
create table if not exists public.bosstraining_time (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null unique,
  user_id uuid not null references public.users(id) on delete cascade,
  boss_stage integer not null check (boss_stage between 1 and 6),
  difficulty text not null check (difficulty in ('easy', 'normal', 'hard')),
  clear_time_ms bigint not null check (clear_time_ms between 1 and 86400000),
  created_at timestamptz not null default now()
);
create index if not exists bosstraining_time_user_created_idx
  on public.bosstraining_time(user_id, created_at desc);
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.bosstraining_time to anon, authenticated;
alter table public.bosstraining_time enable row level security;
drop policy if exists "본인 연습 기록 조회" on public.bosstraining_time;
create policy "본인 연습 기록 조회" on public.bosstraining_time
  for select to authenticated using (user_id = (select auth.uid()));
-- 직접 쓰기 정책은 열지 않습니다. 아래 함수가 인증과 입력을 검증합니다.
create or replace function public.save_boss_training(
  p_run_id uuid, p_boss_stage integer, p_difficulty text, p_clear_time_ms bigint
) returns void language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null or not exists (
    select 1 from auth.identities i where i.user_id = caller and i.provider = 'google'
  ) then raise exception '구글 로그인이 필요합니다' using errcode = '42501'; end if;
  if p_run_id is null or p_boss_stage is null or p_boss_stage not between 1 and 6
    or p_difficulty is null or p_difficulty not in ('easy', 'normal', 'hard')
    or p_clear_time_ms is null or p_clear_time_ms not between 1 and 86400000
  then raise exception '연습 기록이 올바르지 않습니다' using errcode = '22023'; end if;
  insert into public.bosstraining_time(run_id, user_id, boss_stage, difficulty, clear_time_ms)
    values (p_run_id, caller, p_boss_stage, p_difficulty, p_clear_time_ms)
    on conflict (run_id) do nothing;
  if not exists (select 1 from public.bosstraining_time t where t.run_id = p_run_id
    and t.user_id = caller and t.boss_stage = p_boss_stage and t.difficulty = p_difficulty
    and t.clear_time_ms = p_clear_time_ms) then
    raise exception '판 식별자가 이미 사용되었습니다' using errcode = '23505';
  end if;
end;
$$;
revoke all on function public.save_boss_training(uuid, integer, text, bigint) from public, anon, authenticated;
grant execute on function public.save_boss_training(uuid, integer, text, bigint) to authenticated;
commit;
