-- From the repo root, use psql against a disposable database with all migrations applied.
\set ON_ERROR_STOP on
\set server_draft `cat supabase/tests/fixtures/http-server.json`
begin;

create function pg_temp.learning_today() returns date language sql stable as $$
  select public.learning_plan_date(transaction_timestamp(), current_setting('TimeZone'))
$$;

insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000701'),
  ('00000000-0000-4000-8000-000000000702');
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000701';
insert into public.daily_plans (user_id, plan_date, tasks, news_omitted)
  values (auth.uid(), pg_temp.learning_today(), '[{"slot":"full-stack","task":{"topicId":"fullstack-html-exercise-build-a-contact-form-with-native-validation"}}]', true),
         (auth.uid(), pg_temp.learning_today() - 1, '[{"slot":"dsa","task":{"id":"previous"}}]', false);
insert into public.daily_task_completions (user_id, plan_date, slot, task_id)
  values (auth.uid(), pg_temp.learning_today() - 1, 'dsa', 'previous');
insert into public.daily_tech_news (user_id, news_date, story_id, story, is_read)
  values (auth.uid(), pg_temp.learning_today() - 1, 'article-old', '{"title":"Old story"}', true);
insert into public.topic_completions (user_id, topic_id)
  select auth.uid(), topic_id from public.full_stack_extra_steps where position <= 9;
insert into public.daily_full_stack_extras (user_id, plan_date, position, batch_start, topic_id, time_zone)
  values (auth.uid(), pg_temp.learning_today() - 1, 1, 1, 'fullstack-html-concept-attributes', current_setting('TimeZone'));

create function pg_temp.learning_state() returns jsonb language sql stable as $$
  select jsonb_build_array(
    (select jsonb_agg(p order by plan_date) from public.daily_plans p),
    (select jsonb_agg(c order by topic_id) from public.topic_completions c),
    (select jsonb_agg(t order by plan_date) from public.daily_task_completions t),
    (select jsonb_agg(n order by news_date) from public.daily_tech_news n),
    (select jsonb_agg(e order by plan_date, position) from public.daily_full_stack_extras e),
    (select jsonb_agg(s order by position) from public.full_stack_extra_steps s)
  )
$$;
create temp table before_review as select pg_temp.learning_state() as snapshot;

-- Interrupt the actual transition after the update. An exception must roll it back.
create function pg_temp.block_approval() returns trigger language plpgsql as $$
begin
  if current_setting('test.fail_approval', true) = 'on' then
    raise exception 'Simulated failure' using errcode = 'P7701';
  end if;
  return new;
end;
$$;
create trigger fail_approval after update on public.milestone_proposals
  for each row execute function pg_temp.block_approval();

set local role authenticated;
select set_config('test.draft', :'server_draft'::jsonb::text, true) as original \gset
do $$
declare
  original jsonb := current_setting('test.draft')::jsonb;
  first public.milestone_proposals;
  second public.milestone_proposals;
begin
  if has_table_privilege('anon','public.milestone_proposals','select,insert,update,delete')
    or has_function_privilege('anon','public.import_milestone_proposal(jsonb)','execute')
    or has_function_privilege('anon','public.approve_milestone_proposal(uuid)','execute')
    or has_table_privilege('authenticated','public.milestone_proposals','insert,update,delete') then
    raise exception 'Unexpected proposal privileges';
  end if;
  begin
    perform public.import_milestone_proposal(original || '{"approved":true}');
    raise exception 'Imported an already-approved draft';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.import_milestone_proposal(original #- '{steps,-1,prerequisites,-1}');
    raise exception 'Imported the old exercise without Functions';
  exception when invalid_parameter_value then null;
  end;
  first := public.import_milestone_proposal(original);
  second := public.import_milestone_proposal(original);
  if first.status <> 'pending' or first.approved_at is not null or first.draft <> original - 'approved'
    or first is distinct from second or (select count(*) from public.milestone_proposals) <> 1 then
    raise exception 'Import did not preserve a single pending draft';
  end if;
  perform set_config('test.first',first.id::text,true);
  begin
    perform public.import_milestone_proposal(original || '{"title":"Changed"}');
    raise exception 'Replaced reviewed content';
  exception when invalid_parameter_value then null;
  end;
  set local test.fail_approval = 'on';
  begin
    perform public.approve_milestone_proposal(first.id);
    raise exception 'Expected failure';
  exception when sqlstate 'P7701' then null;
  end;
  if not exists (select from public.milestone_proposals where id = first.id and status = 'pending' and approved_at is null) then
    raise exception 'Failed approval did not roll back';
  end if;
end;
$$;

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000702';
do $$
begin
  if exists (select from public.milestone_proposals) then raise exception 'Cross-account read'; end if;
  perform public.import_milestone_proposal(current_setting('test.draft')::jsonb);
  begin
    perform public.approve_milestone_proposal(current_setting('test.first')::uuid);
    raise exception 'Cross-account approval';
  exception when invalid_parameter_value then null;
  end;
end;
$$;

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000701';
set local test.fail_approval = 'off';
do $$
declare
  saved public.milestone_proposals;
begin
  saved := public.approve_milestone_proposal(current_setting('test.first')::uuid);
  -- Replays must not even attempt another update.
  set local test.fail_approval = 'on';
  if saved.status <> 'approved' or saved.approved_at is null
    or saved is distinct from public.approve_milestone_proposal(saved.id)
    or saved is distinct from public.import_milestone_proposal(current_setting('test.draft')::jsonb)
    or saved is distinct from (select p from public.milestone_proposals p where id = saved.id) then
    raise exception 'Approval or duplicate import lost the saved decision';
  end if;
end;
$$;

reset role;
do $$
begin
  if pg_temp.learning_state() is distinct from (select snapshot from before_review) then
    raise exception 'Review changed learning state';
  end if;
  if not exists (select from public.milestone_proposals
    where user_id = '00000000-0000-4000-8000-000000000702' and status = 'pending') then
    raise exception 'Second account was affected';
  end if;
end;
$$;

-- A new fetch sees the approved successor without modifying the required plan.
set local role authenticated;
select public.fetch_daily_full_stack_extras(pg_temp.learning_today(), 0, current_setting('TimeZone'));
do $$
begin
  if (select array_agg(topic_id order by position) from public.daily_full_stack_extras where plan_date = pg_temp.learning_today())
    is distinct from array['fullstack-internet-and-web-fundamentals-concept-client-server-architecture'] then
    raise exception 'Fetch did not use the approved milestone';
  end if;
end;
$$;
rollback;
