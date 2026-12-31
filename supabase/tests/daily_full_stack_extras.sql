-- Run against a disposable database with all migrations applied.
\set server_draft `cat supabase/tests/fixtures/http-server.json`
begin;

create function pg_temp.learning_today() returns date language sql stable as $$
  select public.learning_plan_date(transaction_timestamp(), current_setting('TimeZone'))
$$;

insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000101'),
  ('00000000-0000-4000-8000-000000000102'),
  ('00000000-0000-4000-8000-000000000103'),
  ('00000000-0000-4000-8000-000000000104');

insert into public.daily_plans (user_id, plan_date, tasks, news_omitted) values
  ('00000000-0000-4000-8000-000000000101', pg_temp.learning_today(), '[
    {"slot":"full-stack","required":true,"task":{"id":"fullstack-html-concept-introduction-to-html","topicId":"fullstack-html-concept-introduction-to-html"}},
    {"slot":"dsa","required":true,"task":{"id":"dsa-programming-fundamentals-concept-variables-and-constants","topicId":"dsa-programming-fundamentals-concept-variables-and-constants"}}
  ]', false),
  ('00000000-0000-4000-8000-000000000102', pg_temp.learning_today(), '[]', true),
  ('00000000-0000-4000-8000-000000000103', pg_temp.learning_today(), '[]', false),
  ('00000000-0000-4000-8000-000000000104', pg_temp.learning_today(), '[
    {"slot":"full-stack","required":true,"task":{"id":"fullstack-html-concept-native-form-validation","topicId":"fullstack-html-concept-native-form-validation"}}
  ]', true);

insert into public.daily_tech_news (user_id, news_date, story_id, story, is_read) values
  ('00000000-0000-4000-8000-000000000101', pg_temp.learning_today(), 'article-one', '{"title":"First story"}', false),
  ('00000000-0000-4000-8000-000000000103', pg_temp.learning_today(), 'article-two', '{"title":"Second story"}', true);

insert into public.topic_completions (user_id, topic_id)
  select '00000000-0000-4000-8000-000000000103', topic_id
  from public.full_stack_extra_steps where position <= 9;
-- Leave four independent steps in the approved server milestone.
insert into public.topic_completions (user_id, topic_id)
  select '00000000-0000-4000-8000-000000000103', step->>'topicId'
    from jsonb_array_elements(:'server_draft'::jsonb->'steps') with ordinality as steps(step, n)
    where n <= 5;

-- A returning learner completed the original six lessons before the exercise.
insert into public.topic_completions (user_id, topic_id)
  select '00000000-0000-4000-8000-000000000104', topic_id
  from public.full_stack_extra_steps where position in (1, 2, 4, 5, 6, 8);

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000101';
select public.approve_milestone_proposal((public.import_milestone_proposal(:'server_draft'::jsonb)).id) is not null;

do $$
declare
  uid uuid := auth.uid();
  zone text := current_setting('TimeZone');
  topics text[];
  contact_form text := 'fullstack-html-exercise-build-a-contact-form-with-native-validation';
begin
  insert into public.topic_completions (user_id, topic_id) values (uid, 'fullstack-html-concept-introduction-to-html');
  begin
    perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 0, zone);
    raise exception 'Partial completion unlocked extras';
  exception when invalid_parameter_value then null;
  end;

  insert into public.topic_completions (user_id, topic_id)
    values (uid, 'dsa-programming-fundamentals-concept-variables-and-constants');
  begin
    perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 0, zone);
    raise exception 'Unread news unlocked extras';
  exception when invalid_parameter_value then null;
  end;

  update public.daily_tech_news set is_read = true where user_id = uid and news_date = pg_temp.learning_today();
  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 0, zone);
  select array_agg(topic_id) into topics from public.read_daily_full_stack_extras(array[pg_temp.learning_today()]);
  if topics is distinct from array['fullstack-html-concept-html-document-structure', 'fullstack-html-concept-attributes'] then
    raise exception 'First batch should stop at blocked Forms';
  end if;

  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 2, zone);
  if (select count(*) from public.read_daily_full_stack_extras(array[pg_temp.learning_today()])) <> 2 then
    raise exception 'Unfinished batch changed';
  end if;

  insert into public.topic_completions (user_id, topic_id)
    values (uid, 'fullstack-html-concept-html-document-structure'), (uid, 'fullstack-html-concept-attributes');
  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 0, zone);
  if (select count(*) from public.read_daily_full_stack_extras(array[pg_temp.learning_today()])) <> 2 then
    raise exception 'Stale request added another batch';
  end if;

  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 2, zone);
  select array_agg(topic_id) into topics from public.read_daily_full_stack_extras(array[pg_temp.learning_today()]);
  if topics is distinct from array['fullstack-html-concept-html-document-structure',
      'fullstack-html-concept-attributes', 'fullstack-html-concept-forms'] then
    raise exception 'Second batch did not append Forms';
  end if;
  if (select count(*) from public.read_daily_full_stack_extras(array[pg_temp.learning_today()]) where completed_on = pg_temp.learning_today()) <> 2 then
    raise exception 'Completion was not attributed to its assignment day';
  end if;
  if (select count(*) from public.daily_plans) <> 1 then
    raise exception 'Fetch changed the number of plans or exposed another account';
  end if;

  insert into public.topic_completions (user_id, topic_id) values (uid, 'fullstack-html-concept-forms');
  delete from public.topic_completions where user_id = uid and topic_id = 'fullstack-html-concept-html-document-structure';
  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 3, zone);
  select array_agg(topic_id order by position) into topics from public.daily_full_stack_extras where batch_start = 4;
  if topics is distinct from array['fullstack-html-concept-input-types', 'fullstack-html-concept-labels',
      'fullstack-html-concept-form-submission'] then
    raise exception 'Completing Forms should unlock its three independent topics';
  end if;

  insert into public.topic_completions (user_id, topic_id)
    select uid, topic_id from public.daily_full_stack_extras where batch_start = 4;
  insert into public.topic_completions (user_id, topic_id) values (uid, 'fullstack-html-concept-html-document-structure');
  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 6, zone);
  select array_agg(topic_id) into topics from public.daily_full_stack_extras where batch_start = 7;
  if topics is distinct from array['fullstack-html-concept-native-form-validation'] then
    raise exception 'Native Form Validation must be checked before the exercise';
  end if;

  insert into public.topic_completions (user_id, topic_id) values (uid, 'fullstack-html-concept-native-form-validation');
  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 7, zone);
  select array_agg(topic_id) into topics from public.daily_full_stack_extras where batch_start = 8;
  if topics is distinct from array[contact_form] then
    raise exception 'The contact form must end the batch even with three places left';
  end if;

  insert into public.topic_completions (user_id, topic_id) values (uid, contact_form);
  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 8, zone);
  select array_agg(topic_id order by position) into topics from public.daily_full_stack_extras where batch_start = 9;
  if topics is distinct from array['fullstack-internet-and-web-fundamentals-concept-client-server-architecture'] then
    raise exception 'Checking the contact form should unlock the approved server milestone';
  end if;

  -- A previously assigned exercise may become unchecked after later batches exist.
  insert into public.topic_completions (user_id, topic_id)
    select uid, topic_id from public.daily_full_stack_extras where batch_start = 9;
  delete from public.topic_completions where user_id = uid and topic_id = contact_form;
  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 9, zone);
  if (select count(*) from public.read_daily_full_stack_extras(array[pg_temp.learning_today()])) <> 9 then
    raise exception 'An unchecked exercise in an older batch must still block later topics';
  end if;

  begin
    perform public.fetch_daily_full_stack_extras(pg_temp.learning_today() + 1, 9, zone);
    raise exception 'Fetch accepted a future date';
  exception when invalid_parameter_value then null;
  end;
end;
$$;

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000102';
do $$
begin
  if exists (select 1 from public.read_daily_full_stack_extras(array[pg_temp.learning_today()])) then
    raise exception 'Extras leaked across accounts';
  end if;
  begin
    perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 0, current_setting('TimeZone'));
    raise exception 'Empty day unlocked extras';
  exception when invalid_parameter_value then null;
  end;
end;
$$;

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000103';
select public.approve_milestone_proposal((public.import_milestone_proposal(:'server_draft'::jsonb)).id) is not null;
do $$
begin
  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 0, current_setting('TimeZone'));
  if (select count(*) from public.read_daily_full_stack_extras(array[pg_temp.learning_today()])) <> 4 then
    raise exception 'The news-only day should have received exactly four eligible extras';
  end if;
end;
$$;

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000104';
select public.approve_milestone_proposal((public.import_milestone_proposal(:'server_draft'::jsonb)).id) is not null;
do $$
declare
  topics text[];
begin
  perform public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 0, current_setting('TimeZone'));
  select array_agg(topic_id order by position) into topics from public.daily_full_stack_extras;
  if topics is distinct from array['fullstack-html-concept-attributes', 'fullstack-html-concept-form-submission',
      'fullstack-html-exercise-build-a-contact-form-with-native-validation'] then
    raise exception 'The catch-up batch must reuse old checkmarks and end at the exercise';
  end if;
end;
$$;

rollback;
