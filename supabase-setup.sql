-- Run once in your Supabase project's SQL Editor. No data leaves the browser until login.
begin;
create table if not exists public.training_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 1 check (revision > 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object')
);
alter table public.training_state enable row level security;
revoke all on table public.training_state from anon, authenticated;
grant select, insert, update on table public.training_state to authenticated;
drop policy if exists own_state_select on public.training_state;
create policy own_state_select on public.training_state for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists own_state_insert on public.training_state;
create policy own_state_insert on public.training_state for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists own_state_update on public.training_state;
create policy own_state_update on public.training_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
commit;
