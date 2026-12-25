begin;

create table public.daily_plans (
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_date date not null,
  tasks jsonb not null check (
    case when jsonb_typeof(tasks) = 'array'
      then jsonb_array_length(tasks) > 0
      else false
    end
  ),
  created_at timestamptz not null default now(),
  primary key (user_id, plan_date)
);

alter table public.daily_plans enable row level security;

revoke all on public.daily_plans from public, anon, authenticated;
grant select on public.daily_plans to authenticated;
grant insert (user_id, plan_date, tasks) on public.daily_plans to authenticated;

create policy "Read own daily plans"
  on public.daily_plans for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Create own daily plans"
  on public.daily_plans for insert to authenticated
  with check ((select auth.uid()) = user_id);

commit;
