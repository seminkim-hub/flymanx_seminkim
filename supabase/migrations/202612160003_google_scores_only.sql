-- Google 계정에 연결된 인증 사용자만 점수를 저장할 수 있습니다.
begin;
create or replace function public.save_flyman_score(
  p_run_id uuid, p_score integer, p_stage integer, p_play_time_seconds integer
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null or not exists (
    select 1 from auth.identities i where i.user_id = caller and i.provider = 'google'
  ) then raise exception '구글 로그인이 필요합니다' using errcode = '42501'; end if;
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

revoke all on function public.save_flyman_score(uuid, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.save_flyman_score(uuid, integer, integer, integer) to authenticated;
commit;
