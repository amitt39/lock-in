begin;

create function public.save_daily_dsa_concept(p_plan_date date, p_entry jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
begin
  if account_id is null or p_plan_date is null or (
    jsonb_typeof(p_entry) = 'object'
    and p_entry->>'slot' = 'dsa'
    and p_entry->'required' = 'true'::jsonb
    and jsonb_typeof(p_entry->'task') = 'object'
    and p_entry->'task'->>'id' = p_entry->'task'->>'topicId'
    and p_entry->'task'->>'topicId' ~ '^dsa-(programming-fundamentals|arrays)-(concept|pattern)-[a-z0-9-]+$'
    and char_length(btrim(p_entry->'task'->>'title')) between 1 and 160
    and char_length(btrim(p_entry->'task'->>'theory')) between 1 and 800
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
