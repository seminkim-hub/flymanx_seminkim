-- 점수 저장 및 공개 랭킹. public.users는 기존 사용자 마이그레이션에서 생성합니다.
begin;
create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  score integer not null check (score >= 0),
  created_at timestamptz not null default now()
);
alter table public.scores alter column id set default gen_random_uuid();
alter table public.scores add column if not exists run_id uuid;
alter table public.scores add column if not exists stage integer not null default 1;
alter table public.scores add column if not exists play_time_seconds integer not null default 0;
update public.scores set run_id = id where run_id is null;
alter table public.scores alter column run_id set not null;
create unique index if not exists scores_run_id_unique on public.scores(run_id);
create index if not exists scores_user_created_idx on public.scores(user_id, created_at desc);
alter table public.scores enable row level security;
grant usage on schema public to anon, authenticated;
grant select on table public.scores to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on table public.scores from anon, authenticated;
drop policy if exists scores_insert_own on public.scores;
drop policy if exists scores_read_own on public.scores;
create policy scores_read_own on public.scores for select to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.save_flyman_score(
  p_run_id uuid, p_score integer, p_stage integer, p_play_time_seconds integer
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null then raise exception '로그인이 필요합니다' using errcode = '42501'; end if;
  if p_run_id is null or p_score is null or p_score < 0 or p_score > 100000000
    or p_stage is null or p_stage not between 1 and 6
    or p_play_time_seconds is null or p_play_time_seconds not between 1 and 86400
    or p_score::bigint > 20000 + 10000::bigint * p_play_time_seconds
    or p_stage > least(6, 1 + floor(p_play_time_seconds / 90.0)::integer)
  then raise exception '점수 정보가 올바르지 않습니다' using errcode = '22023'; end if;

  insert into public.scores(run_id, user_id, score, stage, play_time_seconds)
    values (p_run_id, caller, p_score, p_stage, p_play_time_seconds)
    on conflict (run_id) do nothing;
  if not exists (select 1 from public.scores s where s.run_id = p_run_id
    and s.user_id = caller and s.score = p_score and s.stage = p_stage
    and s.play_time_seconds = p_play_time_seconds) then
    raise exception '판 식별자가 이미 사용되었습니다' using errcode = '23505';
  end if;
end;
$$;

-- 내부 순위 계산에는 사용자 식별자가 필요하지만 공개 RPC에는 반환하지 않습니다.
create schema if not exists flyman_private;
revoke all on schema flyman_private from public, anon, authenticated;
create or replace function flyman_private.ranked_scores()
returns table("position" bigint, user_id uuid, score integer, stage integer, created_at timestamptz)
language sql stable set search_path = '' as $$
  with best as (
    select distinct on (s.user_id) s.id, s.user_id, s.score, s.stage, s.created_at
    from public.scores s
    order by s.user_id, s.score desc, s.created_at asc, s.id asc
  )
  select row_number() over (order by b.score desc, b.created_at asc, b.id asc),
    b.user_id, b.score, b.stage, b.created_at from best b;
$$;
revoke all on function flyman_private.ranked_scores() from public, anon, authenticated;

create or replace function public.flyman_leaderboard()
returns table("position" bigint, display_name text, avatar_url text, score integer,
  stage integer, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.position, case when u.display_name like '%@%' then '플레이어' else u.display_name end,
    u.avatar_url, r.score, r.stage, r.created_at
  from flyman_private.ranked_scores() r join public.users u on u.id = r.user_id
  where r.position <= 50 order by r.position;
$$;

create or replace function public.flyman_my_records(p_run_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  result jsonb;
begin
  if caller is null then raise exception '로그인이 필요합니다' using errcode = '42501'; end if;
  select jsonb_build_object(
    'position', (select r.position from flyman_private.ranked_scores() r where r.user_id = caller),
    'best_score', coalesce((select max(s.score) from public.scores s where s.user_id = caller), 0),
    'best_stage', coalesce((select max(s.stage) from public.scores s where s.user_id = caller), 0),
    'best_score_stage', coalesce((select s.stage from public.scores s where s.user_id = caller
      order by s.score desc, s.created_at asc, s.id asc limit 1), 0),
    'total_plays', (select count(*) from public.scores s where s.user_id = caller),
    'average_score', coalesce((select round(avg(s.score)) from public.scores s where s.user_id = caller), 0),
    'is_new_record', case when p_run_id is null then false else exists (
      select 1 from public.scores current_run where current_run.user_id = caller and current_run.run_id = p_run_id
        and not exists (select 1 from public.scores prior where prior.user_id = caller
          and prior.run_id <> p_run_id and prior.score >= current_run.score
          and prior.created_at <= current_run.created_at)
    ) end,
    'recent', coalesce((select jsonb_agg(to_jsonb(q) order by q.created_at desc, q.id desc)
      from (select s.id, s.score, s.stage, s.play_time_seconds, s.created_at from public.scores s
        where s.user_id = caller order by s.created_at desc, s.id desc limit 10) q), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

revoke all on function public.save_flyman_score(uuid, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.flyman_leaderboard() from public, anon, authenticated;
revoke all on function public.flyman_my_records(uuid) from public, anon, authenticated;
grant execute on function public.save_flyman_score(uuid, integer, integer, integer) to authenticated;
grant execute on function public.flyman_leaderboard() to anon, authenticated;
grant execute on function public.flyman_my_records(uuid) to authenticated;
commit;
