begin;

-- A refetch of the same topic on the same day is a new assignment. Old retries
-- must never remove it, even when it occupies the same position.
alter table public.daily_full_stack_extras
  add column assignment_id uuid not null default gen_random_uuid() unique;

-- Include the assignment key in the existing read result for Today's controls.
drop function public.read_daily_full_stack_extras(date[]);
create function public.read_daily_full_stack_extras(p_dates date[])
returns table (plan_date date, topic_id text, batch_start integer, completed_at timestamptz,
               completed_on date, assignment_id uuid)
language sql stable
set search_path = ''
as $$
  select extras.plan_date, extras.topic_id, extras.batch_start, completion.completed_at,
    (completion.completed_at at time zone extras.time_zone)::date, extras.assignment_id
  from public.daily_full_stack_extras as extras
  left join public.topic_completions as completion
    on completion.user_id = extras.user_id and completion.topic_id = extras.topic_id
  where extras.user_id = (select auth.uid()) and extras.plan_date = any(p_dates)
  order by extras.plan_date, extras.position;
$$;

create function public.return_daily_full_stack_extra(p_plan_date date, p_assignment_id uuid)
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
    if (statement_timestamp() at time zone removed.time_zone)::date <> removed.plan_date then
      raise exception 'Only today''s extras can be returned' using errcode = '22023';
    end if;

    -- Only clear the shared checkmark for the assignment's local day.
    delete from public.topic_completions as completion
      where completion.user_id = account_id and completion.topic_id = removed.topic_id
        and (completion.completed_at at time zone removed.time_zone)::date = removed.plan_date;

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

revoke all on function public.read_daily_full_stack_extras(date[]) from public, anon, authenticated;
grant execute on function public.read_daily_full_stack_extras(date[]) to authenticated;
revoke all on function public.return_daily_full_stack_extra(date, uuid) from public, anon, authenticated;
grant execute on function public.return_daily_full_stack_extra(date, uuid) to authenticated;

commit;
