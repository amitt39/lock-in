\set ON_ERROR_STOP on
\set server_draft `cat supabase/tests/fixtures/http-server.json`
begin;
select set_config('test.draft', :'server_draft', true) as draft \gset

insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000901'),
  ('00000000-0000-4000-8000-000000000902'),
  ('00000000-0000-4000-8000-000000000903');
insert into public.learning_goals (user_id, target_role, primary_goal)
  values ('00000000-0000-4000-8000-000000000901', 'Junior Full-Stack Developer', 'Get hired'),
         ('00000000-0000-4000-8000-000000000903', 'Junior Developer', 'Get hired');

set local role service_role;
do $$
declare
  account constant uuid := '00000000-0000-4000-8000-000000000901';
  no_goal constant uuid := '00000000-0000-4000-8000-000000000902';
  snapshot jsonb;
  draft jsonb := current_setting('test.draft')::jsonb;
  token uuid;
begin
  if has_function_privilege('authenticated', 'public.claim_milestone_review(uuid)', 'execute')
    or has_function_privilege('anon', 'public.finish_milestone_review(uuid,uuid,jsonb)', 'execute') then
    raise exception 'Unexpected scheduler privileges';
  end if;
  if public.claim_milestone_review(no_goal)->>'status' <> 'no_goal' then
    raise exception 'Missing goal must skip';
  end if;
  snapshot := public.claim_milestone_review(account);
  token := (snapshot->>'token')::uuid;
  if snapshot->>'anchor' <> 'contact-form' or snapshot->'goal'->>'primary_goal' <> 'Get hired'
    or public.claim_milestone_review(account)->>'status' <> 'review_in_progress' then
    raise exception 'Bad snapshot or duplicate lease';
  end if;
  if public.finish_milestone_review(no_goal, token, draft) <> 'stale'
    or public.finish_milestone_review(account, token, draft) <> 'pending_saved'
    or public.finish_milestone_review(account, token, draft) <> 'stale'
    or public.claim_milestone_review(account)->>'status' <> 'successor_exists' then
    raise exception 'Bad publishing or pending skip behavior';
  end if;
end;
$$;

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000901';
do $$
declare
  proposal public.milestone_proposals;
begin
  select * into strict proposal from public.milestone_proposals;
  if proposal.status <> 'pending' or proposal.approved_at is not null then
    raise exception 'Scheduler approved the draft';
  end if;
  perform public.approve_milestone_proposal(proposal.id);
end;
$$;

reset role;
set local request.jwt.claim.sub = '';
do $$
declare
  account constant uuid := '00000000-0000-4000-8000-000000000901';
  other_account constant uuid := '00000000-0000-4000-8000-000000000903';
  snapshot jsonb;
  token uuid;
begin
  if public.claim_milestone_review(account)->>'status' <> 'successor_exists' then
    raise exception 'Approved but locked successor must skip';
  end if;

  insert into public.topic_completions (user_id, topic_id)
    select account, topic_id from public.full_stack_extra_steps where position <= 9;
  snapshot := public.claim_milestone_review(account);
  if snapshot->>'anchor' <> (current_setting('test.draft')::jsonb->>'id')
    or jsonb_array_length(snapshot->'chain') <> 2 or jsonb_array_length(snapshot->'checked') <> 9 then
    raise exception 'Current milestone did not advance';
  end if;
  token := (snapshot->>'token')::uuid;
  update public.learning_goals set primary_goal = 'Updated goal' where user_id = account;
  if public.finish_milestone_review(account, token, current_setting('test.draft')::jsonb) <> 'stale' then
    raise exception 'Publication used an outdated goal';
  end if;

  snapshot := public.claim_milestone_review(other_account);
  token := (snapshot->>'token')::uuid;
  update public.milestone_review_leases set expires_at = now() - interval '1 second'
    where user_id = other_account;
  snapshot := public.claim_milestone_review(other_account);
  if token = (snapshot->>'token')::uuid or public.finish_milestone_review(other_account, token, null) <> 'stale'
    or public.finish_milestone_review(other_account, (snapshot->>'token')::uuid, null) <> 'released' then
    raise exception 'Expired lease did not recover';
  end if;

  snapshot := public.claim_milestone_review(other_account);
  token := (snapshot->>'token')::uuid;
  perform set_config('request.jwt.claim.sub', other_account::text, true);
  perform public.import_milestone_proposal(current_setting('test.draft')::jsonb);
  if public.finish_milestone_review(other_account, token, current_setting('test.draft')::jsonb) <> 'stale' then
    raise exception 'Publication ignored an intervening manual proposal';
  end if;
end;
$$;

do $$
declare
  account constant uuid := '00000000-0000-4000-8000-000000000901';
  server jsonb := current_setting('test.draft')::jsonb;
  migrations constant text := 'fullstack-sql-and-postgresql-exercise-implement-database-migrations';
  persistence constant text := 'fullstack-sql-and-postgresql-exercise-connect-node-js-to-postgresql';
  postgres_proposal jsonb;
  portfolio_exercise constant text := 'fullstack-asynchronous-javascript-exercise-implement-loading-error-and-empty-states';
  portfolio_draft jsonb;
  result text;
  snapshot jsonb;
  token uuid;
begin
  perform set_config('request.jwt.claim.sub', account::text, true);
  insert into public.topic_completions (user_id, topic_id)
    select account, s->>'topicId' from jsonb_array_elements(server->'steps') s;
  postgres_proposal := server || jsonb_build_object(
    'id', 'postgresql', 'predecessors', jsonb_build_array(server->>'id'), 'completionExercise', persistence,
    'steps', jsonb_build_array(
      jsonb_build_object('topicId', migrations, 'prerequisites', '[]'::jsonb),
      jsonb_build_object('topicId', persistence, 'prerequisites', jsonb_build_array(migrations))
    )
  );
  perform public.approve_milestone_proposal((public.import_milestone_proposal(postgres_proposal)).id);
  insert into public.topic_completions (user_id, topic_id) values (account, persistence);
  if public.claim_milestone_review(account)->>'status' is distinct from 'waiting_for_postgresql' then
    raise exception 'An out-of-order exercise check must not trigger a portfolio draft';
  end if;

  insert into public.topic_completions (user_id, topic_id) values (account, migrations);
  snapshot := public.claim_milestone_review(account);
  token := (snapshot->>'token')::uuid;
  if snapshot->>'anchor' is distinct from 'postgresql'
    or snapshot->'portfolio_ready' is distinct from 'true'::jsonb then
    raise exception 'Completed PostgreSQL should release the portfolio milestone';
  end if;

  portfolio_draft := server || jsonb_build_object(
    'id', 'first-portfolio', 'predecessors', jsonb_build_array('postgresql'),
    'completionExercise', portfolio_exercise, 'steps', jsonb_build_array(
      jsonb_build_object('topicId', portfolio_exercise, 'prerequisites', '[]'::jsonb)
    )
  );
  delete from public.topic_completions where user_id = account and topic_id = persistence;
  if public.finish_milestone_review(account, token, portfolio_draft) is distinct from 'stale' then
    raise exception 'A returned exercise must invalidate an in-flight portfolio draft';
  end if;
  insert into public.topic_completions (user_id, topic_id) values (account, persistence);
  snapshot := public.claim_milestone_review(account);
  token := (snapshot->>'token')::uuid;
  result := public.finish_milestone_review(account, token, portfolio_draft);
  snapshot := public.claim_milestone_review(account);
  if result is distinct from 'pending_saved'
    or snapshot->>'status' is distinct from 'successor_exists'
    or not exists (select from public.milestone_proposals
      where user_id = account and source_id = 'first-portfolio' and approved_at is null) then
    raise exception 'Expected one pending portfolio draft';
  end if;
end;
$$;

rollback;
