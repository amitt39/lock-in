# Run with PostgreSQL's isolationtester on a disposable local database.
# Fetch shares the day lock. A plan save on another date shares the account lock.
setup
{
  insert into auth.users (id) values ('00000000-0000-4000-8000-000000000501');
  set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000501';
  -- A short approved successor gives Fetch a real batch to race against Return.
  insert into public.milestone_proposals (user_id, draft, approved_at)
    select auth.uid(), jsonb_build_object(
      'id', 'blog', 'predecessors', array['contact-form'],
      'steps', jsonb_agg(jsonb_build_object('topicId', topic_id, 'prerequisites', prerequisites) order by position),
      'completionExercise', 'fullstack-html-exercise-build-a-semantic-blog-page'
    ), now()
    from public.full_stack_extra_steps where position in (10, 11, 14);
  insert into public.daily_plans (user_id, plan_date, tasks, news_omitted)
    values (auth.uid(), public.learning_plan_date(statement_timestamp(), current_setting('TimeZone')), jsonb_build_array(jsonb_build_object(
      'slot', 'full-stack', 'required', true,
      'task', jsonb_build_object('topicId', 'fullstack-html-concept-native-form-validation')
    )), true);
  insert into public.topic_completions (user_id, topic_id)
    select auth.uid(), topic_id from public.full_stack_extra_steps where position <= 9;
  insert into public.daily_full_stack_extras
    (user_id, plan_date, position, batch_start, topic_id, assignment_id, time_zone)
    values (auth.uid(), public.learning_plan_date(statement_timestamp(), current_setting('TimeZone')), 1, 1,
      'fullstack-html-exercise-build-a-contact-form-with-native-validation',
      '00000000-0000-4000-8000-000000000502', current_setting('TimeZone'));
}
teardown
{
  delete from auth.users where id = '00000000-0000-4000-8000-000000000501';
}

session "returner"
setup
{
  set role authenticated;
  set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000501';
}
step "return" {
  begin;
  select count(*) from public.return_daily_full_stack_extra(
    public.learning_plan_date(statement_timestamp(), current_setting('TimeZone')), '00000000-0000-4000-8000-000000000502');
}
step "commit_return" { commit; }

session "fetcher"
setup
{
  set role authenticated;
  set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000501';
}
step "fetch" {
  begin;
  select public.fetch_daily_full_stack_extras(public.learning_plan_date(statement_timestamp(), current_setting('TimeZone')), 1, current_setting('TimeZone'));
}
step "remember" {
  create temp table fetched as
    select assignment_id, topic_id from public.daily_full_stack_extras
    where plan_date = public.learning_plan_date(statement_timestamp(), current_setting('TimeZone')) and position > 1;
}
step "commit_fetch" { commit; }
step "return_won" {
  do $$
  begin
    if exists (select from public.daily_full_stack_extras where plan_date = public.learning_plan_date(statement_timestamp(), current_setting('TimeZone'))) then
      raise exception 'Stale fetch crossed the contact form boundary';
    end if;
  end;
  $$;
}
step "fetch_won" {
  do $$
  begin
    if (select array_agg(topic_id order by position) from public.daily_full_stack_extras
        where plan_date = public.learning_plan_date(statement_timestamp(), current_setting('TimeZone'))) is distinct from
          array['fullstack-html-concept-semantic-html', 'fullstack-html-concept-links-and-navigation']
       or (select count(*) from fetched join public.daily_full_stack_extras using (assignment_id, topic_id)) <> 2 then
      raise exception 'Return lost or replaced an assignment from the winning fetch';
    end if;
  end;
  $$;
  insert into public.topic_completions (user_id, topic_id) select auth.uid(), topic_id from fetched;
  drop table fetched;
}
step "refetch" {
  do $$
  declare
    prior_count integer;
    exercise text := 'fullstack-html-exercise-build-a-contact-form-with-native-validation';
  begin
    select count(*) into prior_count from public.daily_full_stack_extras where plan_date = public.learning_plan_date(statement_timestamp(), current_setting('TimeZone'));
    perform public.fetch_daily_full_stack_extras(public.learning_plan_date(statement_timestamp(), current_setting('TimeZone')), prior_count, current_setting('TimeZone'));
    if (select array_agg(topic_id order by position) from public.daily_full_stack_extras
        where plan_date = public.learning_plan_date(statement_timestamp(), current_setting('TimeZone')) and position > prior_count) is distinct from array[exercise]
       or exists (select from public.topic_completions where topic_id = exercise) then
      raise exception 'Only the unchecked contact form should be appended';
    end if;
  end;
  $$;
}

step "save_successor" {
  begin;
  do $$
  declare
    topic text := 'fullstack-html-concept-semantic-html';
  begin
    perform public.save_agent_daily_plan(public.learning_plan_date(statement_timestamp(), current_setting('TimeZone')) - 1, jsonb_build_array(jsonb_build_object(
      'slot', 'full-stack', 'required', true,
      'task', jsonb_build_object('id', topic, 'topicId', topic, 'title', 'Semantic HTML')
    )), null);
  exception when invalid_parameter_value then
    if sqlerrm <> 'Full-Stack eligibility changed' then raise; end if;
  end;
  $$;
}
step "commit_save" { commit; }
step "blocked" {
  do $$
  begin
    if exists (select from public.daily_plans where plan_date = public.learning_plan_date(statement_timestamp(), current_setting('TimeZone')) - 1) then
      raise exception 'Saved a successor after Return';
    end if;
  end;
  $$;
}
step "saved" {
  do $$
  begin
    if (select tasks->0->'task'->>'topicId' from public.daily_plans where plan_date = public.learning_plan_date(statement_timestamp(), current_setting('TimeZone')) - 1)
        is distinct from 'fullstack-html-concept-semantic-html' then
      raise exception 'Return lost the saved plan';
    end if;
  end;
  $$;
}

permutation "return" "fetch" "commit_return" "commit_fetch" "return_won" "refetch"
permutation "fetch" "remember" "return" "commit_fetch" "commit_return" "fetch_won" "refetch"
permutation "return" "save_successor" "commit_return" "commit_save" "blocked" "refetch"
permutation "save_successor" "return" "commit_save" "commit_return" "saved" "refetch"
