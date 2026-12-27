begin;

-- Keep old checkmarks attributed to their original midnight-based day.
-- New checkmarks use the 04:00 local learning-day cutoff.
alter table public.topic_completions add column day_start_hour smallint not null default 0
  check (day_start_hour in (0, 4));
alter table public.daily_task_completions add column day_start_hour smallint not null default 0
  check (day_start_hour in (0, 4));
alter table public.topic_completions alter column day_start_hour set default 4;
alter table public.daily_task_completions alter column day_start_hour set default 4;

create function public.learning_plan_date(p_time timestamptz, p_time_zone text, p_start_hour integer default 4)
returns date
language sql immutable strict
set search_path = ''
as $$
  select ((p_time at time zone p_time_zone) - make_interval(hours => p_start_hour))::date;
$$;

create or replace function public.read_daily_full_stack_extras(p_dates date[])
returns table (plan_date date, topic_id text, batch_start integer, completed_at timestamptz,
               completed_on date, assignment_id uuid)
language sql stable
set search_path = ''
as $$
  select extras.plan_date, extras.topic_id, extras.batch_start, completion.completed_at,
    public.learning_plan_date(completion.completed_at, extras.time_zone, completion.day_start_hour), extras.assignment_id
  from public.daily_full_stack_extras as extras
  left join public.topic_completions as completion
    on completion.user_id = extras.user_id and completion.topic_id = extras.topic_id
  where extras.user_id = (select auth.uid()) and extras.plan_date = any(p_dates)
  order by extras.plan_date, extras.position;
$$;

create or replace function public.return_daily_full_stack_extra(p_plan_date date, p_assignment_id uuid)
returns table (plan_date date, topic_id text, batch_start integer, completed_at timestamptz,
               completed_on date, assignment_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  removed public.daily_full_stack_extras%rowtype;
  next_position integer;
begin
  if account_id is null then
    raise exception 'Sign in to return an extra' using errcode = '42501';
  end if;
  if p_plan_date is null or p_assignment_id is null then
    raise exception 'Missing extra assignment' using errcode = '22023';
  end if;

  -- Share Fetch more's per-account, per-day lock.
  perform 1 from public.daily_plans as plan
    where plan.user_id = account_id and plan.plan_date = p_plan_date
    for update;

  delete from public.daily_full_stack_extras as extra
    where extra.user_id = account_id and extra.plan_date = p_plan_date
      and extra.assignment_id = p_assignment_id
    returning extra.* into removed;

  if found then
    if public.learning_plan_date(statement_timestamp(), removed.time_zone) <> removed.plan_date then
      raise exception 'Only today''s extras can be returned' using errcode = '22023';
    end if;

    -- Only clear the shared checkmark for the assignment's local day.
    delete from public.topic_completions as completion
      where completion.user_id = account_id and completion.topic_id = removed.topic_id
        and public.learning_plan_date(completion.completed_at, removed.time_zone, completion.day_start_hour) = removed.plan_date;

    -- Fetch more appends at count + 1. Close the gap in ascending order to
    -- respect the unique position constraint and keep each batch together.
    for next_position in
      select extra.position from public.daily_full_stack_extras as extra
      where extra.user_id = account_id and extra.plan_date = p_plan_date
        and extra.position > removed.position
      order by extra.position
    loop
      update public.daily_full_stack_extras as extra
        set position = next_position - 1,
            batch_start = case when extra.batch_start > removed.position
              then extra.batch_start - 1 else extra.batch_start end
        where extra.user_id = account_id and extra.plan_date = p_plan_date
          and extra.position = next_position;
    end loop;
  end if;

  -- A replay also sees the latest list, including any replacement assignment.
  return query select * from public.read_daily_full_stack_extras(array[p_plan_date]);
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
    or p_plan_date <> public.learning_plan_date(statement_timestamp(), p_time_zone) then
    raise exception 'Extras require the current learning day' using errcode = '22023';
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
