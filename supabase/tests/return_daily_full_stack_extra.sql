-- Run against a disposable database with all migrations applied.
\set server_draft `cat supabase/tests/fixtures/http-server.json`
begin;

create function pg_temp.learning_today() returns date language sql stable as $$
  select public.learning_plan_date(transaction_timestamp(), current_setting('TimeZone'))
$$;

insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000201'),
  ('00000000-0000-4000-8000-000000000202');

insert into public.daily_plans (user_id, plan_date, tasks, news_omitted) values
  ('00000000-0000-4000-8000-000000000201', pg_temp.learning_today(), '[
    {"slot":"full-stack","required":true,"task":{"id":"fullstack-html-concept-input-types","topicId":"fullstack-html-concept-input-types"}}
  ]', true),
  ('00000000-0000-4000-8000-000000000201', pg_temp.learning_today() - 1, '[]', true),
  ('00000000-0000-4000-8000-000000000202', pg_temp.learning_today(), '[]', true);

insert into public.topic_completions (user_id, topic_id, completed_at)
  select '00000000-0000-4000-8000-000000000201', topic_id,
    case when topic_id = 'fullstack-html-concept-input-types' then now() else now() - interval '1 day' end
  from public.full_stack_extra_steps where position <= 5 or topic_id = 'fullstack-html-concept-form-submission';

insert into public.daily_full_stack_extras
  (user_id, plan_date, topic_id, assignment_id, position, batch_start, time_zone) values
  ('00000000-0000-4000-8000-000000000201', pg_temp.learning_today() - 1, 'fullstack-html-concept-forms',
   '00000000-0000-4000-8000-000000000301', 1, 1, current_setting('TimeZone')),
  ('00000000-0000-4000-8000-000000000202', pg_temp.learning_today(), 'fullstack-html-concept-labels',
   '00000000-0000-4000-8000-000000000302', 1, 1, current_setting('TimeZone'));
insert into public.topic_completions (user_id, topic_id)
  values ('00000000-0000-4000-8000-000000000202', 'fullstack-html-concept-labels');

-- Force a failure between the two deletes to verify transaction rollback.
create function pg_temp.fail_extra_delete() returns trigger language plpgsql as $$
begin
  if current_setting('test.fail_extra_delete', true) = 'on' then
    if exists (select 1 from public.daily_full_stack_extras
               where user_id = old.user_id and plan_date = pg_temp.learning_today() and topic_id = old.topic_id) then
      raise exception 'Expected assignment removal before clearing its completion';
    end if;
    raise exception 'Simulated checkmark failure' using errcode = 'P0002';
  end if;
  return old;
end;
$$;
create trigger fail_extra_delete before delete on public.topic_completions
  for each row execute function pg_temp.fail_extra_delete();

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000201';
select public.approve_milestone_proposal((public.import_milestone_proposal(:'server_draft'::jsonb)).id) is not null;
insert into public.topic_completions (user_id, topic_id)
  select auth.uid(), step->>'topicId'
    from jsonb_array_elements(:'server_draft'::jsonb->'steps') with ordinality as steps(step, n)
    where n <= 2;

do $$
declare
  zone text := current_setting('TimeZone');
  labels text := 'fullstack-html-concept-labels';
  validation text := 'fullstack-html-concept-native-form-validation';
  old_id uuid;
  new_id uuid;
  other_id uuid;
  required_plan jsonb;
  result text[];
begin
  select tasks into required_plan from public.daily_plans where plan_date = pg_temp.learning_today();
  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 0, zone);
  select assignment_id into strict old_id from public.read_daily_full_stack_extras(array[pg_temp.learning_today()])
    where topic_id = labels;
  select assignment_id into strict other_id from public.read_daily_full_stack_extras(array[pg_temp.learning_today()])
    where topic_id = validation;
  insert into public.topic_completions (user_id, topic_id) values (auth.uid(), labels);

  perform set_config('test.fail_extra_delete', 'on', true);
  begin
    perform public.return_daily_full_stack_extra(pg_temp.learning_today(), old_id);
    raise exception 'Expected a simulated failure';
  exception when no_data_found then null;
  end;
  perform set_config('test.fail_extra_delete', 'off', true);
  if not exists (select 1 from public.read_daily_full_stack_extras(array[pg_temp.learning_today()])
                 where assignment_id = old_id and completed_on = pg_temp.learning_today()) then
    raise exception 'Failed return lost the assignment or completion';
  end if;

  select array_agg(topic_id) into result from public.return_daily_full_stack_extra(pg_temp.learning_today(), old_id);
  if result is distinct from array[validation] or
     exists (select 1 from public.topic_completions where topic_id = labels) then
    raise exception 'Checked return did not remove exactly the assignment and shared completion';
  end if;
  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 1, zone);
  if (select count(*) from public.daily_full_stack_extras where plan_date = pg_temp.learning_today()) <> 1 then
    raise exception 'Remaining unfinished extra should still block Fetch more';
  end if;
  perform public.return_daily_full_stack_extra(pg_temp.learning_today(), other_id);
  if exists (select 1 from public.read_daily_full_stack_extras(array[pg_temp.learning_today()])) then
    raise exception 'Unchecked return was still visible on refresh';
  end if;

  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 0, zone);
  select array_agg(topic_id order by position) into result from public.daily_full_stack_extras
    where plan_date = pg_temp.learning_today();
  if result is distinct from array[labels, validation] then
    raise exception 'Refetch should stop before the blocked contact form';
  end if;
  select assignment_id into strict new_id from public.daily_full_stack_extras where topic_id = labels;
  perform public.return_daily_full_stack_extra(pg_temp.learning_today(), old_id);
  if old_id = new_id or not exists (select 1 from public.read_daily_full_stack_extras(array[pg_temp.learning_today()])
                                  where assignment_id = new_id and completed_at is null) then
    raise exception 'A stale retry changed the new unchecked assignment';
  end if;
  insert into public.topic_completions (user_id, topic_id) values (auth.uid(), labels), (auth.uid(), validation);
  perform public.return_daily_full_stack_extra(pg_temp.learning_today(), old_id);
  if not exists (select 1 from public.read_daily_full_stack_extras(array[pg_temp.learning_today()])
                 where assignment_id = new_id and completed_on = pg_temp.learning_today()) then
    raise exception 'A repeated return removed the refetched assignment or its checkmark';
  end if;

  -- Finish the contact form batch to unlock Lifecycle and Introduction to JavaScript.
  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 2, zone);
  insert into public.topic_completions (user_id, topic_id)
    values (auth.uid(), 'fullstack-html-exercise-build-a-contact-form-with-native-validation');
  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 3, zone);

  -- Removing an earlier assignment must leave room for a later fetch and
  -- preserve the current batch even when its first row moves.
  perform public.return_daily_full_stack_extra(pg_temp.learning_today(), new_id);
  if (select array_agg(batch_start order by position) from public.daily_full_stack_extras
      where plan_date = pg_temp.learning_today()) is distinct from array[1,2,3,3] then
    raise exception 'Returning a non-tail assignment changed the remaining batches';
  end if;
  insert into public.topic_completions (user_id, topic_id)
    select auth.uid(), topic_id from public.daily_full_stack_extras
    where plan_date = pg_temp.learning_today() and batch_start = 3;
  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 4, zone);
  if not exists (select 1 from public.daily_full_stack_extras where position = 5 and topic_id = labels)
     or exists (select 1 from public.daily_full_stack_extras where position > 5) then
    raise exception 'Next fetch must append Labels and stop before the approved successor';
  end if;

  begin
    perform public.return_daily_full_stack_extra(pg_temp.learning_today() - 1, '00000000-0000-4000-8000-000000000301');
    raise exception 'A stale page returned a historical extra';
  exception when invalid_parameter_value then null;
  end;
  perform public.return_daily_full_stack_extra(pg_temp.learning_today(), '00000000-0000-4000-8000-000000000302');
  if not exists (select 1 from public.read_daily_full_stack_extras(array[pg_temp.learning_today() - 1])
                 where completed_on = pg_temp.learning_today() - 1 and topic_id = 'fullstack-html-concept-forms')
     or not exists (select 1 from public.topic_completions where topic_id = validation)
     or not exists (select 1 from public.topic_completions where topic_id = 'fullstack-html-concept-input-types')
     or required_plan is distinct from (select tasks from public.daily_plans where plan_date = pg_temp.learning_today()) then
    raise exception 'Earlier History, a sibling checkmark, or the required checklist changed';
  end if;
end;
$$;

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000202';
do $$
begin
  if not exists (select 1 from public.read_daily_full_stack_extras(array[pg_temp.learning_today()])
                 where assignment_id = '00000000-0000-4000-8000-000000000302' and completed_on = pg_temp.learning_today()) then
    raise exception 'Another account returned this assignment or deleted its checkmark';
  end if;
end;
$$;

rollback;
