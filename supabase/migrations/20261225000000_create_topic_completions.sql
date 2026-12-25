begin;

create table public.topic_completions (
  user_id uuid not null references auth.users(id) on delete cascade,
  topic_id text not null check (btrim(topic_id) <> ''),
  completed_at timestamptz not null default now(),
  primary key (user_id, topic_id)
);

alter table public.topic_completions enable row level security;

revoke all on public.topic_completions from public, anon, authenticated;
grant select, insert, delete on public.topic_completions to authenticated;

create policy "Read own completions"
  on public.topic_completions for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Add own completions"
  on public.topic_completions for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Remove own completions"
  on public.topic_completions for delete to authenticated
  using ((select auth.uid()) = user_id);

commit;
