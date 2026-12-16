-- 게임 사용자와 플레이별 점수
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.users to anon, authenticated;
-- 계정 식별 정보와 가입 시각은 사용자가 변경할 수 없습니다.
revoke update on table public.users from anon, authenticated;
grant update (display_name, avatar_url) on table public.users to authenticated;
alter table public.users enable row level security;

-- 대시보드에서 사용자 테이블을 먼저 적용한 경우에도 재실행할 수 있습니다.
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'users' and policyname = 'users_read_own') then
    create policy users_read_own on public.users for select to authenticated using ((select auth.uid()) = id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'users' and policyname = 'users_update_own') then
    create policy users_update_own on public.users for update to authenticated
      using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
  end if;
end $$;

create or replace function public.handle_flyman_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.users (id, email, display_name, avatar_url)
  values (new.id, new.email, new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'avatar_url')
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_flyman_user() from public, anon, authenticated;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'on_flyman_user_created' and tgrelid = 'auth.users'::regclass) then
    create trigger on_flyman_user_created after insert on auth.users
      for each row execute function public.handle_flyman_user();
  end if;
end $$;

-- 이미 가입한 사용자도 한 번만 등록합니다.
insert into public.users (id, email, display_name, avatar_url)
select id, email, raw_user_meta_data ->> 'full_name', raw_user_meta_data ->> 'avatar_url'
from auth.users on conflict (id) do nothing;
