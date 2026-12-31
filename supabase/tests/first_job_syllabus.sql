begin;

insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-8000-000000000003');

insert into public.topic_completions (user_id, topic_id)
values ('00000000-0000-4000-8000-000000000002', 'fullstack-html-concept-html-document-structure'),
       ('00000000-0000-4000-8000-000000000002', 'dsa-time-and-space-complexity-concept-big-o-notation'),
       ('00000000-0000-4000-8000-000000000002', 'job-proof-deployed-project');

insert into public.daily_plans (user_id, plan_date, tasks, news_omitted)
values ('00000000-0000-4000-8000-000000000002', '2026-12-26',
  '[{"slot":"ai-lesson","task":{"id":"ai-concepts-origins-what-is-ai","title":"Saved AI task"},"required":true}]', false);

-- Complete both required tracks through the penultimate Shipping topic for a returning account.
insert into public.topic_completions (user_id, topic_id)
select '00000000-0000-4000-8000-000000000003', topic.topic_id
from public.first_job_syllabus as topic
where topic.track = 'dsa'
   or topic.position < (select position from public.first_job_syllabus where topic_id = 'fullstack-syllabus-shipping-build');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);

do $$
declare
  tz constant text := 'Asia/Kolkata';
  day date := public.learning_plan_date(statement_timestamp(), tz);
  saved jsonb;
  entry uuid;
  ids text[];
begin
  perform public.open_syllabus_day(day);
  select tasks into saved from public.daily_plans where plan_date = day and news_omitted;
  if saved is null or jsonb_path_query_array(saved, '$[*].task.title')
       <> '["HTML: document structure, semantic tags, links, images", "Big O"]'::jsonb then
    raise exception 'Fresh Today incorrect: %', saved;
  end if;
  if exists (select 1 from public.topic_completions) or exists (select 1 from public.daily_tech_news) then
    raise exception 'Fresh Today started checked or added Tech news';
  end if;

  begin
    perform public.fetch_daily_extras(day, 0, tz, 'full-stack');
    raise exception 'Fetch worked before the required checklist was complete';
  exception when invalid_parameter_value then
    null;
  end;

  insert into public.topic_completions (user_id, topic_id)
  select auth.uid(), task->'task'->>'topicId' from jsonb_array_elements(saved) as task;
  perform public.open_syllabus_day(day);
  if (select tasks from public.daily_plans where plan_date = day) is distinct from saved then
    raise exception 'Reopen replaced the saved checklist';
  end if;

  perform public.fetch_daily_extras(day, 0, tz, 'full-stack');
  perform public.fetch_daily_extras(day, 1, tz, 'full-stack');
  perform public.fetch_daily_extras(day, 0, tz, 'dsa');
  perform public.fetch_daily_extras(day, 0, tz, 'dsa');
  select array_agg(topic_id order by batch_start) into ids from public.read_daily_extras(array[day]);
  if ids is distinct from array['fullstack-syllabus-web-basics-forms', 'dsa-syllabus-dsa-collections'] then
    raise exception 'Separate batches or retry protection failed: %', ids;
  end if;

  select assignment_id into entry from public.read_daily_extras(array[day]) where track = 'full-stack';
  perform public.return_daily_extra(day, entry);
  if exists (select 1 from public.read_daily_extras(array[day]) where assignment_id = entry)
     or not exists (select 1 from public.read_daily_extras(array[day]) where track = 'dsa') then
    raise exception 'Return did not remove just the requested assignment';
  end if;
  perform public.fetch_daily_extras(day, 0, tz, 'full-stack');

  perform public.open_syllabus_day(day + 1);
  if (select jsonb_path_query_array(tasks, '$[*].task.topicId') from public.daily_plans where plan_date = day + 1)
       <> to_jsonb(ids) then
    raise exception 'Unfinished extras did not remain eligible the next day';
  end if;
end;
$$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);

do $$
declare
  ids text[];
begin
  perform public.open_syllabus_day('2026-12-26');
  if (select tasks->0->'task'->>'title' from public.daily_plans where plan_date = '2026-12-26')
      is distinct from 'Saved AI task' then
    raise exception 'The migration replaced a saved historical day';
  end if;
  select array_agg(topic_id order by syllabus_position) into ids from public.next_syllabus_topics();
  if ids is distinct from array['fullstack-syllabus-web-basics-html', 'dsa-syllabus-dsa-collections'] then
    raise exception 'Exact ID reuse or legacy scope isolation failed: %', ids;
  end if;

  -- Mark the final lesson early and verify it cannot make the Build jump the queue.
  insert into public.topic_completions (user_id, topic_id) values (auth.uid(), 'fullstack-syllabus-web-basics-tailwind');
  if (select topic_id from public.next_syllabus_topics() where track = 'full-stack')
      is distinct from 'fullstack-syllabus-web-basics-html' then
    raise exception 'An early checkmark let Full-Stack skip the first unchecked topic';
  end if;
  insert into public.topic_completions (user_id, topic_id)
  select auth.uid(), 'fullstack-syllabus-web-basics-' || lesson
  from unnest(array['html','forms','accessibility','css','layout','responsive']) as lesson;
  if (select topic_id from public.next_syllabus_topics() where track = 'full-stack')
      is distinct from 'fullstack-syllabus-web-basics-build' then
    raise exception 'The module did not end with its Build checkpoint';
  end if;
  insert into public.topic_completions (user_id, topic_id) values (auth.uid(), 'fullstack-syllabus-web-basics-build');
  if (select topic_id from public.next_syllabus_topics() where track = 'full-stack')
      is distinct from 'fullstack-syllabus-javascript-types' then
    raise exception 'Checking the Build did not unlock the next module';
  end if;
end;
$$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000003', true);

do $$
declare
  tz constant text := 'Asia/Kolkata';
  day date := public.learning_plan_date(statement_timestamp(), tz);
begin
  perform public.open_syllabus_day(day);
  if (select jsonb_path_query_array(tasks, '$[*].task.topicId') from public.daily_plans where plan_date = day)
       is distinct from '["fullstack-syllabus-shipping-build"]'::jsonb then
    raise exception 'Later leaked before Shipping or finished DSA appeared';
  end if;
  insert into public.topic_completions (user_id, topic_id) values (auth.uid(), 'fullstack-syllabus-shipping-build');
  perform public.fetch_daily_extras(day, 0, tz, 'dsa');
  perform public.fetch_daily_extras(day, 0, tz, 'full-stack');
  if (select array_agg(topic_id) from public.read_daily_extras(array[day]))
       is distinct from array['fullstack-syllabus-startup-extras-llm'] then
    raise exception 'Shipping failed to unlock Later or a finished track got extras';
  end if;
  perform public.open_syllabus_day(day + 1);
  if (select jsonb_path_query_array(tasks, '$[*].task.topicId') from public.daily_plans where plan_date = day + 1)
       is distinct from '["fullstack-syllabus-startup-extras-llm"]'::jsonb then
    raise exception 'Later did not appear on the next Today';
  end if;
  insert into public.topic_completions (user_id, topic_id)
    values (auth.uid(), 'fullstack-syllabus-startup-extras-llm'), (auth.uid(), 'fullstack-syllabus-startup-extras-system-design');
  perform public.open_syllabus_day(day + 2);
  if (select tasks from public.daily_plans where plan_date = day + 2) is distinct from '[]'::jsonb then
    raise exception 'An exhausted syllabus produced more daily work';
  end if;
end;
$$;

reset role;

-- A finished Full-Stack track leaves DSA available.
insert into public.topic_completions (user_id, topic_id)
select '00000000-0000-4000-8000-000000000002', topic_id
from public.first_job_syllabus where track = 'full-stack'
on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
select public.open_syllabus_day('2026-12-27');

do $$
begin
  if (select jsonb_path_query_array(tasks, '$[*].slot') from public.daily_plans where plan_date = '2026-12-27')
      is distinct from '["dsa"]'::jsonb then
    raise exception 'An exhausted Full-Stack track hid DSA';
  end if;
  if to_regprocedure('public.claim_milestone_review(uuid)') is not null
     or to_regprocedure('public.finish_milestone_review(uuid,uuid,jsonb)') is not null
     or to_regprocedure('public.import_milestone_proposal(jsonb)') is not null
     or has_table_privilege('service_role', 'public.milestone_proposals', 'INSERT') then
    raise exception 'The retired reviewer still has a proposal write path';
  end if;
end;
$$;

rollback;
