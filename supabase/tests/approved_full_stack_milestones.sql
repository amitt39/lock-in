-- Run with psql from the repo root against a disposable migrated database.
\set ON_ERROR_STOP on
\set server_draft `cat supabase/tests/fixtures/http-server.json`
begin;

create function pg_temp.learning_today() returns date language sql stable as $$
  select public.learning_plan_date(transaction_timestamp(), current_setting('TimeZone'))
$$;
select set_config('test.server', :'server_draft'::jsonb::text, true) as original \gset

insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000801'),
  ('00000000-0000-4000-8000-000000000802');
insert into public.topic_completions (user_id, topic_id)
  select u.id, s.topic_id from auth.users u cross join public.full_stack_extra_steps s
  where u.id in ('00000000-0000-4000-8000-000000000801', '00000000-0000-4000-8000-000000000802')
    and s.position <= 9;

create function pg_temp.next_topic() returns text language sql stable as $$
  select topic_id from public.read_full_stack_milestone()
    where not completed order by step_number limit 1
$$;

create function pg_temp.task(id text) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('slot', 'full-stack', 'required', true,
    'task', jsonb_build_object('id', id, 'topicId', id, 'title', 'Test topic')))
$$;

create function pg_temp.reject_save(tasks jsonb) returns void language plpgsql as $$
begin
  begin
    perform public.save_agent_daily_plan(pg_temp.learning_today(), tasks,
      '{"id":"article-test","title":"Test","url":"https://example.com/test"}');
    raise exception 'Saved an ineligible or missing Full-Stack assignment %', tasks;
  exception when invalid_parameter_value then null;
  end;
  if exists (select from public.daily_plans where plan_date = pg_temp.learning_today())
    or exists (select from public.daily_tech_news where news_date = pg_temp.learning_today()) then
    raise exception 'Rejected save left a partial plan';
  end if;
end;
$$;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000801';
do $$
declare
  draft jsonb := current_setting('test.server')::jsonb;
  first_step text := draft->'steps'->0->>'topicId';
  starter_exercise text := 'fullstack-html-exercise-build-a-contact-form-with-native-validation';
  labels text := 'fullstack-html-concept-labels';
  proposal public.milestone_proposals;
begin
  if has_function_privilege('anon', 'public.read_full_stack_milestone()', 'execute')
    or has_any_column_privilege('authenticated', 'public.daily_plans', 'insert')
    or has_function_privilege('authenticated', 'public.save_daily_dsa_concept(date,jsonb)', 'execute') then
    raise exception 'Unexpected reader or alternate plan write access';
  end if;
  if exists (select from public.read_full_stack_milestone()) then
    raise exception 'Missing successor did not pause';
  end if;
  proposal := public.import_milestone_proposal(draft);
  perform pg_temp.reject_save(pg_temp.task(first_step));
  delete from public.topic_completions where topic_id = labels;
  perform public.approve_milestone_proposal(proposal.id);
  if pg_temp.next_topic() is distinct from labels then
    raise exception 'Checked exercise hid a missing predecessor step';
  end if;
  perform pg_temp.reject_save(pg_temp.task(first_step));
  delete from public.topic_completions where topic_id = starter_exercise;
  insert into public.topic_completions (user_id, topic_id) values (auth.uid(), labels);
  if pg_temp.next_topic() is distinct from starter_exercise then
    raise exception 'Early approval bypassed the exercise';
  end if;
  perform pg_temp.reject_save(pg_temp.task(first_step));
  insert into public.topic_completions (user_id, topic_id) values (auth.uid(), starter_exercise);
  if pg_temp.next_topic() is distinct from first_step then raise exception 'Wrong successor'; end if;
  perform pg_temp.reject_save('[]');
  perform pg_temp.reject_save(pg_temp.task('fullstack-html-concept-semantic-html'));
  perform pg_temp.reject_save(pg_temp.task(draft->'steps'->1->>'topicId'));
  perform public.save_agent_daily_plan(pg_temp.learning_today(), pg_temp.task(first_step), null);
  insert into public.topic_completions (user_id, topic_id) values (auth.uid(), first_step);
  perform public.save_agent_daily_plan(pg_temp.learning_today(), pg_temp.task(pg_temp.next_topic()), null);
  if (select tasks from public.daily_plans where plan_date = pg_temp.learning_today()) is distinct from pg_temp.task(first_step) then
    raise exception 'Same-day save replaced the first assignment';
  end if;
end;
$$;

-- The other account has the same checkmarks but its own pending decision.
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000802';
do $$
declare
  draft jsonb := current_setting('test.server')::jsonb;
  proposal public.milestone_proposals;
  dsa jsonb := '[{"slot":"dsa","required":true,"task":{"id":"dsa-test","topicId":"dsa-test","title":"Test"}}]';
  functions text := 'fullstack-javascript-fundamentals-concept-functions';
  exercise text := draft->>'completionExercise';
  zone text := current_setting('TimeZone');
  old_assignment uuid;
begin
  proposal := public.import_milestone_proposal(draft);
  if exists (select from public.read_full_stack_milestone()) then raise exception 'Approval leaked'; end if;
  perform pg_temp.reject_save(pg_temp.task(draft->'steps'->0->>'topicId'));
  perform public.save_agent_daily_plan(pg_temp.learning_today(), dsa, null);
  insert into public.topic_completions (user_id, topic_id) values (auth.uid(), 'dsa-test');
  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 0, zone);
  if exists (select from public.daily_full_stack_extras) then raise exception 'Pending extras'; end if;
  perform public.approve_milestone_proposal(proposal.id);
  insert into public.topic_completions (user_id, topic_id)
    select auth.uid(), step->>'topicId' from jsonb_array_elements(draft->'steps') step
    where step->>'topicId' not in (functions, exercise);
  if (select count(*) from public.read_full_stack_milestone()) <> 10
    or pg_temp.next_topic() is distinct from functions
    or (select eligible from public.read_full_stack_milestone() where topic_id = exercise) is distinct from false then
    raise exception 'Missing Functions did not block the final exercise';
  end if;
  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 0, zone);
  if (select array_agg(topic_id) from public.daily_full_stack_extras) is distinct from array[functions] then
    raise exception 'A new assignment counted as a checkmark';
  end if;
  insert into public.topic_completions (user_id, topic_id) values (auth.uid(), functions);
  if pg_temp.next_topic() is distinct from exercise then raise exception 'Exercise still blocked'; end if;
  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 1, zone);
  insert into public.topic_completions (user_id, topic_id) values (auth.uid(), exercise);
  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 2, zone);
  if exists (select from public.read_full_stack_milestone())
    or (select array_agg(topic_id order by position) from public.daily_full_stack_extras)
        is distinct from array[functions, exercise] then
    raise exception 'Completed server milestone fell back to the catalog';
  end if;
  -- A third milestone may depend on both the server and earlier HTML skills.
  -- Reopening the server must also close this boundary for new assignments.
  proposal := public.import_milestone_proposal(draft || jsonb_build_object(
    'id', 'blog', 'predecessors', array['contact-form', draft->>'id'],
    'steps', '[
      {"topicId":"fullstack-html-concept-semantic-html","prerequisites":["fullstack-html-concept-html-document-structure"]},
      {"topicId":"fullstack-html-concept-links-and-navigation","prerequisites":["fullstack-html-concept-html-document-structure"]},
      {"topicId":"fullstack-html-exercise-build-a-semantic-blog-page","prerequisites":["fullstack-html-concept-semantic-html","fullstack-html-concept-links-and-navigation"]}
    ]'::jsonb,
    'completionExercise', 'fullstack-html-exercise-build-a-semantic-blog-page'
  ));
  perform public.approve_milestone_proposal(proposal.id);
  if pg_temp.next_topic() is distinct from 'fullstack-html-concept-semantic-html' then
    raise exception 'Approved third milestone did not open';
  end if;
  select assignment_id into strict old_assignment from public.daily_full_stack_extras where topic_id = functions;
  perform public.return_daily_full_stack_extra(pg_temp.learning_today(), old_assignment);
  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 1, zone);
  if pg_temp.next_topic() is distinct from functions
    or (select array_agg(topic_id order by position) from public.daily_full_stack_extras)
        is distinct from array[exercise, functions]
    or not exists (select from public.topic_completions where topic_id = exercise)
    or (select tasks from public.daily_plans where plan_date = pg_temp.learning_today()) is distinct from dsa then
    raise exception 'Return changed other assignments, checkmarks or the paused day';
  end if;
end;
$$;
rollback;
