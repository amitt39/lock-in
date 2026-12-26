begin;

create table public.learning_goals (
  user_id uuid primary key references auth.users(id) on delete cascade,
  target_role text not null check (target_role ~ '[^[:space:]]'),
  primary_goal text not null check (primary_goal ~ '[^[:space:]]'),
  target_date date
);

alter table public.learning_goals enable row level security;

revoke all on public.learning_goals from public, anon, authenticated;
grant select, insert, update on public.learning_goals to authenticated;

create policy "Read own learning goal"
  on public.learning_goals for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Create own learning goal"
  on public.learning_goals for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Edit own learning goal"
  on public.learning_goals for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

commit;
