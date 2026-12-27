begin;

-- Choose the starter per account so switching tracks leaves existing plans,
-- checkmarks, and the approvals on the original track available as history.
create table public.full_stack_react_first_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.full_stack_react_first_accounts enable row level security;
revoke all on public.full_stack_react_first_accounts from public, anon, authenticated, service_role;

insert into public.full_stack_extra_steps (position, topic_id, prerequisites, prerequisite_only) values
  (166, 'fullstack-react-exercise-build-a-product-listing-page', '{}', false),
  (167, 'fullstack-react-exercise-build-a-search-filter', array['fullstack-react-exercise-build-a-product-listing-page'], false),
  (168, 'fullstack-react-exercise-build-a-notes-application', array['fullstack-react-exercise-build-a-search-filter'], false);

create function public.full_stack_starter(p_user_id uuid)
returns table (starter_id text, steps jsonb)
language plpgsql stable set search_path = ''
as $$
declare
  react_topics constant text[] := array[
    'fullstack-react-exercise-build-a-product-listing-page',
    'fullstack-react-exercise-build-a-search-filter'
  ];
begin
  if exists (select 1 from public.full_stack_react_first_accounts where user_id = p_user_id) then
    starter_id := 'react-product-list';
    select jsonb_agg(jsonb_build_object('topicId', s.topic_id, 'prerequisites', s.prerequisites)
                     order by chosen.position) into steps
    from unnest(react_topics) with ordinality as chosen(topic_id, position)
    join public.full_stack_extra_steps s on s.topic_id = chosen.topic_id;
    if jsonb_array_length(steps) is distinct from cardinality(react_topics) then
      raise exception 'Missing React starter milestone' using errcode = '22023';
    end if;
  else
    starter_id := 'contact-form';
    select jsonb_agg(jsonb_build_object('topicId', s.topic_id, 'prerequisites', s.prerequisites)
                     order by s.position) into steps
    from public.full_stack_extra_steps s where s.position between 1 and 9;
    if jsonb_array_length(steps) is distinct from 9 or steps->-1->>'topicId' <>
        'fullstack-html-exercise-build-a-contact-form-with-native-validation' then
      raise exception 'Missing contact form milestone' using errcode = '22023';
    end if;
  end if;
  return next;
end;
$$;
revoke all on function public.full_stack_starter(uuid) from public, anon, authenticated, service_role;

create or replace function public.read_full_stack_milestone()
returns table (step_number integer, topic_id text, prerequisite_only boolean,
               completed boolean, eligible boolean)
language plpgsql stable security definer set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  milestone_id text;
  predecessors jsonb := '[]';
  completed_milestones text[] := '{}';
  topic_sources jsonb := '{}';
  checked text[];
  steps jsonb;
  step jsonb;
  requirements text[];
  catalog public.full_stack_extra_steps;
  unfinished boolean;
begin
  if account_id is null then
    raise exception 'Sign in to read milestones' using errcode = '42501';
  end if;

  select coalesce(array_agg(c.topic_id), '{}') into checked
    from public.topic_completions c where c.user_id = account_id;
  select root.starter_id, root.steps into milestone_id, steps
  from public.full_stack_starter(account_id) root;

  loop
    unfinished := false;
    -- Validate the actual approved order, including additional proposal
    -- prerequisites such as Functions. No missing or forward references.
    for step in select value from jsonb_array_elements(steps)
    loop
      select * into catalog from public.full_stack_extra_steps s where s.topic_id = step->>'topicId';
      if not found or topic_sources ? catalog.topic_id
         or coalesce((step->>'prerequisiteOnly')::boolean, false) <> catalog.prerequisite_only then
        raise exception 'Invalid milestone topic %', step->>'topicId' using errcode = '22023';
      end if;
      requirements := array(select jsonb_array_elements_text(step->'prerequisites'));
      if not catalog.prerequisites <@ requirements or exists (
        select from unnest(requirements) as r(id)
        where (topic_sources->>r.id = milestone_id or predecessors ? (topic_sources->>r.id)) is not true
      ) then
        raise exception 'Invalid milestone prerequisites for %', catalog.topic_id using errcode = '22023';
      end if;
      topic_sources := topic_sources || jsonb_build_object(catalog.topic_id, milestone_id);
      unfinished := unfinished or not catalog.topic_id = any(checked);
    end loop;

    if unfinished then
      return query
        select n::integer, item->>'topicId', coalesce((item->>'prerequisiteOnly')::boolean, false),
               (item->>'topicId') = any(checked),
               not (item->>'topicId') = any(checked) and
                 array(select jsonb_array_elements_text(item->'prerequisites')) <@ checked
        from jsonb_array_elements(steps) with ordinality as ordered(item, n)
        order by n;
      return;
    end if;

    completed_milestones := array_append(completed_milestones, milestone_id);
    -- Follow a single chain. A later approval cannot replace an earlier
    -- approved successor of the same milestone.
    select p.source_id, p.draft->'predecessors', p.draft->'steps'
      into milestone_id, predecessors, steps
      from public.milestone_proposals p
      where p.user_id = account_id and p.approved_at is not null
        and p.draft->'predecessors' ? milestone_id
        and p.draft->'predecessors' <@ to_jsonb(completed_milestones)
        and not p.source_id = any(completed_milestones)
      order by p.approved_at, p.id limit 1;
    if not found then return; end if;
    -- The proposal table already enforces that the last ID matches completionExercise.
    if steps->-1->>'topicId' not like 'fullstack-%-exercise-%' then
      raise exception 'Missing milestone exercise' using errcode = '22023';
    end if;
  end loop;
end;
$$;

create or replace function public.milestone_review_context(p_user_id uuid)
returns jsonb
language plpgsql stable set search_path = ''
as $$
declare
  anchor text;
  persistence_exercise constant text := 'fullstack-sql-and-postgresql-exercise-connect-node-js-to-postgresql';
  portfolio_ready boolean := false;
  steps jsonb;
  checked text[];
  history jsonb := '[]';
  visited text[] := '{}';
  goal jsonb;
  successor public.milestone_proposals;
begin
  select to_jsonb(g) - 'user_id' into goal from public.learning_goals g where g.user_id = p_user_id;
  if goal is null then return jsonb_build_object('status', 'no_goal'); end if;

  select coalesce(array_agg(c.topic_id order by c.topic_id), '{}') into checked
  from public.topic_completions c where c.user_id = p_user_id;

  select root.starter_id, root.steps into anchor, steps
  from public.full_stack_starter(p_user_id) root;

  loop
    history := history || jsonb_build_array(anchor);
    if exists (
      select 1 from jsonb_array_elements(steps) as step where not (step->>'topicId' = any(checked))
    ) then
      -- The final exercise checkmark is the learner's independent confirmation.
      if steps->-1->>'topicId' = persistence_exercise then
        return jsonb_build_object('status', 'waiting_for_postgresql');
      end if;
      exit;
    end if;
    portfolio_ready := portfolio_ready or (steps->-1->>'topicId' = persistence_exercise);
    visited := array_append(visited, anchor);
    select p.* into successor from public.milestone_proposals p
    where p.user_id = p_user_id and p.approved_at is not null
      and p.draft->'predecessors' ? anchor
      and p.draft->'predecessors' <@ to_jsonb(visited)
      and not p.source_id = any(visited)
    order by p.approved_at, p.id limit 1;
    exit when not found;
    anchor := successor.source_id;
    steps := successor.draft->'steps';
  end loop;

  if exists (
    select 1 from public.milestone_proposals p
    where p.user_id = p_user_id and p.draft->'predecessors' ? anchor
      and not (history ? p.source_id)
  ) then
    return jsonb_build_object('status', 'successor_exists');
  end if;

  return jsonb_build_object('status', 'ready', 'anchor', anchor, 'goal', goal,
    'chain', history, 'checked', to_jsonb(checked), 'portfolio_ready', portfolio_ready);
end;
$$;

commit;
