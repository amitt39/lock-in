# Run with isolationtester on a disposable migrated database. Each second
# writer must wait and then use the committed approval or saved plan.
setup
{
  insert into auth.users (id) values ('00000000-0000-4000-8000-000000000901');
  set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000901';
  insert into public.milestone_proposals (id, user_id, draft)
    select '00000000-0000-4000-8000-000000000902', auth.uid(), jsonb_build_object(
      'id', 'blog', 'predecessors', array['contact-form'],
      'steps', jsonb_agg(jsonb_build_object('topicId', topic_id, 'prerequisites', prerequisites) order by position),
      'completionExercise', 'fullstack-html-exercise-build-a-semantic-blog-page'
    )
    from public.full_stack_extra_steps where position in (10, 11, 14);
  insert into public.topic_completions (user_id, topic_id)
    select auth.uid(), topic_id from public.full_stack_extra_steps where position <= 9;
  insert into public.daily_plans (user_id, plan_date, tasks, news_omitted)
    values (auth.uid(), public.learning_plan_date(statement_timestamp(), current_setting('TimeZone')), jsonb_build_array(jsonb_build_object(
      'slot', 'full-stack', 'task', jsonb_build_object('topicId', 'fullstack-html-concept-forms')
    )), true);
}
teardown
{
  delete from auth.users where id = '00000000-0000-4000-8000-000000000901';
}

session "approver"
setup
{
  set role authenticated;
  set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000901';
}
step "approve" {
  begin;
  select status from public.approve_milestone_proposal('00000000-0000-4000-8000-000000000902');
}
step "commit_approval" { commit; }

session "selector"
setup
{
  set role authenticated;
  set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000901';
}
step "fetch" {
  begin;
  select public.fetch_daily_full_stack_extras(public.learning_plan_date(statement_timestamp(), current_setting('TimeZone')), 0, current_setting('TimeZone'));
}
step "save" {
  begin;
  -- An in-flight request selected no Full-Stack task before approval.
  do $$
  begin
    perform public.save_agent_daily_plan(public.learning_plan_date(statement_timestamp(), current_setting('TimeZone')) - 1, '[]', null);
  exception when invalid_parameter_value then
    if sqlerrm <> 'Full-Stack eligibility changed' then raise; end if;
  end;
  $$;
}
step "commit_selection" { commit; }
step "paused" {
  do $$
  begin
    if exists (select from public.daily_full_stack_extras) then
      raise exception 'Fetch used an uncommitted successor';
    end if;
  end;
  $$;
}
step "unlocked" {
  do $$
  begin
    if (select array_agg(topic_id order by position) from public.daily_full_stack_extras)
        is distinct from array['fullstack-html-concept-semantic-html', 'fullstack-html-concept-links-and-navigation'] then
      raise exception 'Fetch missed a committed approval';
    end if;
  end;
  $$;
}
step "rejected" {
  do $$
  begin
    if exists (select from public.daily_plans where plan_date = public.learning_plan_date(statement_timestamp(), current_setting('TimeZone')) - 1) then
      raise exception 'Stale selection left a plan after approval';
    end if;
  end;
  $$;
}
step "preserved" {
  do $$
  begin
    if (select tasks from public.daily_plans where plan_date = public.learning_plan_date(statement_timestamp(), current_setting('TimeZone')) - 1) is distinct from '[]'::jsonb then
      raise exception 'Later approval changed an existing plan';
    end if;
  end;
  $$;
}

permutation "approve" "fetch" "commit_approval" "commit_selection" "unlocked"
permutation "fetch" "approve" "commit_selection" "commit_approval" "paused" "fetch" "commit_selection" "unlocked"
permutation "approve" "save" "commit_approval" "commit_selection" "rejected"
permutation "save" "approve" "commit_selection" "commit_approval" "preserved"
