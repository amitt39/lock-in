begin;

create table public.daily_tech_news (
  user_id uuid not null references auth.users(id) on delete cascade,
  news_date date not null,
  story_id text not null check (btrim(story_id) <> ''),
  story jsonb not null check (jsonb_typeof(story) = 'object'),
  is_read boolean not null default false,
  primary key (user_id, news_date),
  unique (user_id, story_id)
);

alter table public.daily_tech_news enable row level security;

revoke all on public.daily_tech_news from public, anon, authenticated;
grant select on public.daily_tech_news to authenticated;
grant insert (user_id, news_date, story_id, story) on public.daily_tech_news to authenticated;
grant update (is_read) on public.daily_tech_news to authenticated;

create policy "Read own tech news"
  on public.daily_tech_news for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Save own tech news"
  on public.daily_tech_news for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Mark own tech news read"
  on public.daily_tech_news for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

commit;
