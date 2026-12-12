-- 한글 Ear: таблица прогресса. Выполнить один раз: Supabase → SQL Editor → New query → Run.
-- У каждого аккаунта одна строка; правила RLS пускают человека только к его собственной строке.

create table if not exists public.progress (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.progress enable row level security;

drop policy if exists "progress: read own" on public.progress;
drop policy if exists "progress: insert own" on public.progress;
drop policy if exists "progress: update own" on public.progress;

create policy "progress: read own" on public.progress
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "progress: insert own" on public.progress
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "progress: update own" on public.progress
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- анонимным посетителям таблица недоступна совсем
revoke all on public.progress from anon;
grant select, insert, update on public.progress to authenticated;
