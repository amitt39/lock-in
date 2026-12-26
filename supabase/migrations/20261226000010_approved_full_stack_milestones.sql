begin;

-- The starter is always approved. Only walk past a milestone when every one of
-- its steps is checked, even if its exercise was checked out of order.
create function public.read_full_stack_milestone()
returns table (step_number integer, topic_id text, prerequisite_only boolean,
               completed boolean, eligible boolean)
language plpgsql stable security definer set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  milestone_id text := 'contact-form';
  predecessors jsonb := '[]';
  completed_milestones text[] := '{}';
  topic_sources jsonb := '{}';
  checked text[];
  steps jsonb;
  step jsonb;
  requirements text[];
  catalog public.full_stack_extra_steps;
  unfinished boolean;
begin
  if account_id is null then
    raise exception 'Sign in to read milestones' using errcode = '42501';
  end if;

  select coalesce(array_agg(c.topic_id), '{}') into checked
    from public.topic_completions c where c.user_id = account_id;
  select jsonb_agg(jsonb_build_object('topicId', s.topic_id, 'prerequisites', s.prerequisites)
                   order by s.position) into steps
    from public.full_stack_extra_steps s where s.position between 1 and 9;
  if jsonb_array_length(steps) is distinct from 9 or steps->-1->>'topicId' <>
      'fullstack-html-exercise-build-a-contact-form-with-native-validation' then
    raise exception 'Missing contact form milestone' using errcode = '22023';
  end if;

  loop
    unfinished := false;
    -- Validate the actual approved order, including additional proposal
    -- prerequisites such as Functions. No missing or forward references.
    for step in select value from jsonb_array_elements(steps)
    loop
      select * into catalog from public.full_stack_extra_steps s where s.topic_id = step->>'topicId';
      if not found or topic_sources ? catalog.topic_id
         or coalesce((step->>'prerequisiteOnly')::boolean, false) <> catalog.prerequisite_only then
        raise exception 'Invalid milestone topic %', step->>'topicId' using errcode = '22023';
      end if;
      requirements := array(select jsonb_array_elements_text(step->'prerequisites'));
      if not catalog.prerequisites <@ requirements or exists (
        select from unnest(requirements) as r(id)
        where (topic_sources->>r.id = milestone_id or predecessors ? (topic_sources->>r.id)) is not true
      ) then
        raise exception 'Invalid milestone prerequisites for %', catalog.topic_id using errcode = '22023';
      end if;
      topic_sources := topic_sources || jsonb_build_object(catalog.topic_id, milestone_id);
      unfinished := unfinished or not catalog.topic_id = any(checked);
    end loop;

    if unfinished then
      return query
        select n::integer, item->>'topicId', coalesce((item->>'prerequisiteOnly')::boolean, false),
               (item->>'topicId') = any(checked),
               not (item->>'topicId') = any(checked) and
                 array(select jsonb_array_elements_text(item->'prerequisites')) <@ checked
        from jsonb_array_elements(steps) with ordinality as ordered(item, n)
        order by n;
      return;
    end if;

    completed_milestones := array_append(completed_milestones, milestone_id);
    -- Follow a single chain. A later approval cannot replace an earlier
    -- approved successor of the same milestone.
    select p.source_id, p.draft->'predecessors', p.draft->'steps'
      into milestone_id, predecessors, steps
      from public.milestone_proposals p
      where p.user_id = account_id and p.approved_at is not null
        and p.draft->'predecessors' ? milestone_id
        and p.draft->'predecessors' <@ to_jsonb(completed_milestones)
        and not p.source_id = any(completed_milestones)
      order by p.approved_at, p.id limit 1;
    if not found then return; end if;
    -- The proposal table already enforces that the last ID matches completionExercise.
    if steps->-1->>'topicId' not like 'fullstack-%-exercise-%' then
      raise exception 'Missing milestone exercise' using errcode = '22023';
    end if;
  end loop;
end;
$$;

revoke all on function public.read_full_stack_milestone() from public, anon, authenticated;
grant execute on function public.read_full_stack_milestone() to authenticated;

-- Approval and checkmarks affect every date. Hold a per-account lock until
-- commit, including for direct All topics writes and Return's completion delete.
create function public.lock_full_stack_progress() returns void
language sql set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtextextended('lock-in:milestones:' || auth.uid()::text, 0));
$$;

create function public.serialize_milestone_changes() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.lock_full_stack_progress();
  return null;
end;
$$;

revoke all on function public.lock_full_stack_progress() from public, anon, authenticated;
revoke all on function public.serialize_milestone_changes() from public, anon, authenticated;

create trigger serialize_milestone_approval before update of approved_at on public.milestone_proposals
  for each statement execute function public.serialize_milestone_changes();
create trigger serialize_topic_checks before insert or delete on public.topic_completions
  for each statement execute function public.serialize_milestone_changes();

-- The agent RPC is the only client write path for a new checklist.
revoke insert (user_id, plan_date, tasks) on public.daily_plans from authenticated;
revoke execute on function public.save_daily_dsa_concept(date, jsonb) from authenticated;

create or replace function public.save_agent_daily_plan(p_plan_date date, p_tasks jsonb, p_story jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  expected_topic text;
  next_eligible boolean;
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

  -- The model may have been in flight during an approval, return or check.
  -- A saved winner always takes precedence over the current eligibility.
  perform public.lock_full_stack_progress();
  if exists (select from public.daily_plans where user_id = account_id and plan_date = p_plan_date) then
    return;
  end if;
  select topic_id, eligible into expected_topic, next_eligible from public.read_full_stack_milestone()
    where not completed order by step_number limit 1;
  if next_eligible is false or expected_topic is distinct from (
    select entry->'task'->>'topicId' from jsonb_array_elements(p_tasks) as task(entry)
    where entry->>'slot' = 'full-stack'
  ) then
    raise exception 'Full-Stack eligibility changed' using errcode = '22023';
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

create or replace function public.fetch_daily_full_stack_extras(p_plan_date date, p_expected_count integer, p_time_zone text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  plan public.daily_plans%rowtype;
  checked_topics text[];
  checklist_ids text[];
  existing_ids text[];
  news_read boolean;
  latest_batch integer;
  candidate record;
  count_before integer;
  added integer := 0;
begin
  if account_id is null then
    raise exception 'Sign in to fetch extras' using errcode = '42501';
  end if;
  if p_plan_date is null or p_expected_count is null or p_expected_count < 0 or p_time_zone is null
    or p_plan_date <> (statement_timestamp() at time zone p_time_zone)::date then
    raise exception 'Extras require the current local date' using errcode = '22023';
  end if;

  -- Serialize requests for this account and date without altering the required checklist.
  select * into plan from public.daily_plans
    where user_id = account_id and plan_date = p_plan_date
    for update;
  if not found then
    raise exception 'No daily checklist' using errcode = '22023';
  end if;

  -- As in Return, acquire the day lock first, then the account lock.
  perform public.lock_full_stack_progress();
  select coalesce(array_agg(topic_id), '{}') into checked_topics
    from public.topic_completions where user_id = account_id;
  select coalesce(array_agg(topic_id order by position), '{}'), max(batch_start) into existing_ids, latest_batch
    from public.daily_full_stack_extras where user_id = account_id and plan_date = p_plan_date;
  count_before := cardinality(existing_ids);

  -- A stale click gets the current list on reload, even if that batch is already checked.
  if count_before <> p_expected_count or exists (
    select 1 from public.daily_full_stack_extras
    where user_id = account_id and plan_date = p_plan_date and batch_start = latest_batch
      and not topic_id = any(checked_topics)
  ) then return; end if;

  if not plan.news_omitted then
    select is_read into news_read from public.daily_tech_news
      where user_id = account_id and news_date = p_plan_date;
  end if;

  if (news_read is null and not exists (
      select 1 from jsonb_array_elements(plan.tasks) as task(entry)
        where entry->'required' is distinct from 'false'::jsonb
    )) or news_read is false or exists (
      select 1 from jsonb_array_elements(plan.tasks) as task(entry)
      where entry->'required' is distinct from 'false'::jsonb
        and (case when entry->'task'->>'topicId' is not null
          then entry->'task'->>'topicId' = any(checked_topics)
          else exists (
            select 1 from public.daily_task_completions as done
            where done.user_id = account_id and done.plan_date = p_plan_date
              and done.slot = entry->>'slot' and done.task_id = entry->'task'->>'id'
          )
        end) is not true
    ) then
    raise exception 'Finish the required checklist first' using errcode = '22023';
  end if;

  -- Older checklists can store entries with only a task ID. Exclude both forms.
  select coalesce(array_agg(coalesce(entry->'task'->>'topicId', entry->'task'->>'id')), '{}')
    into checklist_ids
    from jsonb_array_elements(plan.tasks) as task(entry)
    where coalesce(entry->'task'->>'topicId', entry->'task'->>'id') is not null;

  for candidate in
    select topic_id, eligible from public.read_full_stack_milestone()
      where not completed and not prerequisite_only
        and not topic_id = any(checklist_ids || existing_ids)
      order by step_number
  loop
    exit when not candidate.eligible;
    added := added + 1;
    insert into public.daily_full_stack_extras (user_id, plan_date, position, batch_start, topic_id, time_zone)
    values (account_id, p_plan_date, count_before + added, count_before + 1, candidate.topic_id, p_time_zone);
    exit when added = 4;
  end loop;
end;
$$;

commit;
