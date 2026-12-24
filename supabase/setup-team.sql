-- 한글 Ear: «Неделя вместе». Выполнить один раз: Supabase → SQL Editor → New query → вставить всё → Run.
-- Строка появляется, только когда человек сам нажал «Участвовать». Видят её только другие участники.
-- Здесь хранятся имя, очки за неделю и цель. Почты и остального прогресса в таблице нет.

create table if not exists public.team (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 24),
  week       date not null,
  points     integer not null default 0 check (points between 0 and 100000),
  goal       integer not null default 150 check (goal between 1 and 10000),
  updated_at timestamptz not null default now()
);

alter table public.team enable row level security;

-- участвует ли тот, кто спрашивает (отдельная функция: правило не может читать собственную таблицу)
create or replace function public.in_team() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.team where user_id = (select auth.uid())) $$;
revoke all on function public.in_team() from public, anon;
grant execute on function public.in_team() to authenticated;

drop policy if exists "team: members read" on public.team;
drop policy if exists "team: join" on public.team;
drop policy if exists "team: update own" on public.team;
drop policy if exists "team: leave" on public.team;

create policy "team: members read" on public.team
  for select to authenticated using ((select auth.uid()) = user_id or (select public.in_team()));
create policy "team: join" on public.team
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "team: update own" on public.team
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "team: leave" on public.team
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.team from anon, authenticated;
grant select, insert, update, delete on public.team to authenticated;
