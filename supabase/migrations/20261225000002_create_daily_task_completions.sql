begin;

create table public.daily_task_completions (
  user_id uuid not null,
  plan_date date not null,
  slot text not null check (btrim(slot) <> ''),
  task_id text not null check (btrim(task_id) <> ''),
  completed_at timestamptz not null default now(),
  primary key (user_id, plan_date, slot, task_id),
  foreign key (user_id, plan_date)
    references public.daily_plans(user_id, plan_date) on delete cascade
);

alter table public.daily_task_completions enable row level security;

revoke all on public.daily_task_completions from public, anon, authenticated;
grant select, delete on public.daily_task_completions to authenticated;
grant insert (user_id, plan_date, slot, task_id) on public.daily_task_completions to authenticated;

create policy "Read own checklist completions"
  on public.daily_task_completions for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Add own checklist completions"
  on public.daily_task_completions for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Remove own checklist completions"
  on public.daily_task_completions for delete to authenticated
  using ((select auth.uid()) = user_id);

commit;
