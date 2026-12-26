begin;

alter table public.daily_plans
  drop constraint daily_plans_tasks_check,
  add constraint daily_plans_tasks_check check (jsonb_typeof(tasks) = 'array');

create or replace function public.save_agent_daily_plan(p_plan_date date, p_tasks jsonb, p_story jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  selected_story_id text := p_story->>'id';
begin
  p_story := nullif(p_story, 'null'::jsonb);
  if account_id is null or p_plan_date is null
     or jsonb_typeof(p_tasks) is distinct from 'array'
     or (p_story is not null and (
       jsonb_typeof(p_story) = 'object'
       and selected_story_id ~ '^article-[A-Za-z0-9_-]+$'
       and char_length(selected_story_id) <= 512
       and jsonb_typeof(p_story->'title') = 'string'
       and char_length(btrim(p_story->>'title')) between 1 and 250
       and jsonb_typeof(p_story->'url') = 'string'
       and p_story->>'url' like 'https://%'
     ) is not true) then
    raise exception 'Invalid daily plan' using errcode = '22023';
  end if;

  if jsonb_array_length(p_tasks) > 3
     or (select count(distinct entry->>'slot') from jsonb_array_elements(p_tasks) as task(entry))
        <> jsonb_array_length(p_tasks)
     or exists (
       select 1 from jsonb_array_elements(p_tasks) as task(entry)
       where (
         entry->'required' = 'true'::jsonb
         and jsonb_typeof(entry->'task') = 'object'
         and jsonb_typeof(entry->'task'->'id') = 'string'
         and entry->'task'->'id' = entry->'task'->'topicId'
         and jsonb_typeof(entry->'task'->'title') = 'string'
         and char_length(btrim(entry->'task'->>'title')) between 1 and 250
         and case entry->>'slot'
           when 'full-stack' then (
             entry->'task'->>'id' ~ '^fullstack-[a-z0-9-]+$'
             or entry->'task'->>'id' in (
               'dbms-relational-model-what-is-the-relational-model',
               'dbms-indexing-and-hashing-why-indexing-improves-query-performance'
             )
           )
           when 'dsa' then entry->'task'->>'id' ~ '^dsa-[a-z0-9-]+$'
           when 'ai-lesson' then entry->'task'->>'id' ~ '^ai-concepts-[a-z0-9-]+$'
           else false
         end
       ) is not true
     ) then
    raise exception 'Invalid roadmap tasks' using errcode = '22023';
  end if;

  -- Claim the date before writing the news row. A conflict waits for the winning transaction.
  insert into public.daily_plans (user_id, plan_date, tasks, news_omitted)
  values (account_id, p_plan_date, p_tasks, p_story is null)
  on conflict (user_id, plan_date) do nothing;
  if not found or p_story is null then return; end if;

  insert into public.daily_tech_news as news (user_id, news_date, story_id, story)
  values (account_id, p_plan_date, selected_story_id, p_story)
  on conflict (user_id, news_date) do update
    set story_id = excluded.story_id, story = excluded.story, is_read = false
    where news.story_id not like 'article-%'
      and news.story->>'url' ~* '^https://github[.]com/[^/]+/[^/]+/releases/tag/';

  -- Keep an article already saved for this date, including its read status.
  if not found and not exists (
    select 1 from public.daily_tech_news
    where user_id = account_id and news_date = p_plan_date and story_id = selected_story_id
  ) then
    raise exception 'Daily news already assigned' using errcode = '23505';
  end if;
end;
$$;

revoke all on function public.save_agent_daily_plan(date, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.save_agent_daily_plan(date, jsonb, jsonb) to authenticated;

commit;
