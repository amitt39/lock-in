begin;

-- Both claim and finish read this context, so returning a checkmark during
-- a review invalidates the draft before it can be saved.
create or replace function public.milestone_review_context(p_user_id uuid)
returns jsonb
language plpgsql stable set search_path = ''
as $$
declare
  anchor text := 'contact-form';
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

  select jsonb_agg(jsonb_build_object('topicId', s.topic_id, 'prerequisites', s.prerequisites)
                   order by s.position) into steps
  from public.full_stack_extra_steps s where s.position between 1 and 9;
  if jsonb_array_length(steps) is distinct from 9 or steps->-1->>'topicId' <>
      'fullstack-html-exercise-build-a-contact-form-with-native-validation' then
    raise exception 'Missing starter milestone';
  end if;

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
