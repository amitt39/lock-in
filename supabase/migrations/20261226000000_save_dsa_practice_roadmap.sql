begin;

create or replace function public.save_daily_dsa_concept(p_plan_date date, p_entry jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  task jsonb := p_entry->'task';
begin
  if account_id is null or p_plan_date is null or (
    jsonb_typeof(p_entry) = 'object'
    and p_entry->>'slot' = 'dsa'
    and p_entry->'required' = 'true'::jsonb
    and jsonb_typeof(task) = 'object'
    and jsonb_typeof(task->'id') = 'string'
    and task->'id' = task->'topicId'
    and task->>'topicId' ~ '^dsa-([a-z0-9]+-)+(concept|pattern)-[a-z0-9]+(-[a-z0-9]+)*$'
    and jsonb_typeof(task->'title') = 'string'
    and char_length(btrim(task->>'title')) between 1 and 160
  ) is not true then
    raise exception 'Invalid DSA concept' using errcode = '22023';
  end if;

  insert into public.daily_plans as plan (user_id, plan_date, tasks)
  values (account_id, p_plan_date, jsonb_build_array(p_entry))
  on conflict (user_id, plan_date) do update
    set tasks = plan.tasks || excluded.tasks
    where not plan.tasks @> '[{"slot":"dsa"}]'::jsonb;
end;
$$;

revoke all on function public.save_daily_dsa_concept(date, jsonb) from public, anon, authenticated;
grant execute on function public.save_daily_dsa_concept(date, jsonb) to authenticated;

commit;
