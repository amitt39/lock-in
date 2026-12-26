# Run with PostgreSQL's isolationtester on a disposable local database.
# The second RPC must wait for the plan lock in both permutations.
setup
{
  insert into auth.users (id) values ('00000000-0000-4000-8000-000000000501');
  set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000501';
  insert into public.daily_plans (user_id, plan_date, tasks, news_omitted)
    values (auth.uid(), current_date, jsonb_build_array(jsonb_build_object(
      'slot', 'full-stack', 'required', true,
      'task', jsonb_build_object('topicId', 'fullstack-html-concept-native-form-validation')
    )), true);
  insert into public.topic_completions (user_id, topic_id)
    select auth.uid(), topic_id from public.full_stack_extra_steps where position <= 9;
  insert into public.daily_full_stack_extras
    (user_id, plan_date, position, batch_start, topic_id, assignment_id, time_zone)
    values (auth.uid(), current_date, 1, 1,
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
    current_date, '00000000-0000-4000-8000-000000000502');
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
  select public.fetch_daily_full_stack_extras(current_date, 1, current_setting('TimeZone'));
}
step "remember" {
  create temp table fetched as
    select assignment_id, topic_id from public.daily_full_stack_extras
    where plan_date = current_date and position > 1;
}
step "commit_fetch" { commit; }
step "return_won" {
  do $$
  begin
    if exists (select from public.daily_full_stack_extras where plan_date = current_date) then
      raise exception 'Stale fetch crossed the contact form boundary';
    end if;
  end;
  $$;
}
step "fetch_won" {
  do $$
  begin
    if (select array_agg(topic_id order by position) from public.daily_full_stack_extras
        where plan_date = current_date) is distinct from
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
    select count(*) into prior_count from public.daily_full_stack_extras where plan_date = current_date;
    perform public.fetch_daily_full_stack_extras(current_date, prior_count, current_setting('TimeZone'));
    if (select array_agg(topic_id order by position) from public.daily_full_stack_extras
        where plan_date = current_date and position > prior_count) is distinct from array[exercise]
       or exists (select from public.topic_completions where topic_id = exercise) then
      raise exception 'Only the unchecked contact form should be appended';
    end if;
  end;
  $$;
}

permutation "return" "fetch" "commit_return" "commit_fetch" "return_won" "refetch"
permutation "fetch" "remember" "return" "commit_fetch" "commit_return" "fetch_won" "refetch"
