begin;

create table public.milestone_review_leases (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token uuid not null default gen_random_uuid(),
  anchor text not null,
  goal jsonb not null,
  expires_at timestamptz not null
);

alter table public.milestone_review_leases enable row level security;
revoke all on public.milestone_review_leases from public, anon, authenticated, service_role;

-- Manual imports and the reviewer share the progress lock used for approval and checkmarks.
create trigger serialize_milestone_import before insert on public.milestone_proposals
  for each statement execute function public.serialize_milestone_changes();

create function public.milestone_review_context(p_user_id uuid)
returns jsonb
language plpgsql stable set search_path = ''
as $$
declare
  anchor text := 'contact-form';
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
    exit when exists (
      select 1 from jsonb_array_elements(steps) as step where not (step->>'topicId' = any(checked))
    );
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
    'chain', history, 'checked', to_jsonb(checked));
end;
$$;

create function public.claim_milestone_review(p_user_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  context jsonb;
  token uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('lock-in:milestones:' || p_user_id::text, 0));
  context := public.milestone_review_context(p_user_id);
  if context->>'status' <> 'ready' then return context; end if;

  insert into public.milestone_review_leases as lease (user_id, anchor, goal, expires_at)
  values (p_user_id, context->>'anchor', context->'goal', clock_timestamp() + interval '10 minutes')
  on conflict (user_id) do update set token = excluded.token, anchor = excluded.anchor,
    goal = excluded.goal, expires_at = excluded.expires_at
    where lease.expires_at <= clock_timestamp()
  returning lease.token into token;
  if not found then return jsonb_build_object('status', 'review_in_progress'); end if;

  return context || jsonb_build_object('token', token,
    'milestones', (select coalesce(jsonb_agg(p.draft), '[]') from public.milestone_proposals p
      where p.user_id = p_user_id and context->'chain' ? p.source_id),
    'catalog', (select jsonb_agg(jsonb_build_object('topicId', s.topic_id,
      'prerequisites', s.prerequisites, 'prerequisiteOnly', s.prerequisite_only) order by s.position)
      from public.full_stack_extra_steps s));
end;
$$;

create function public.finish_milestone_review(p_user_id uuid, p_token uuid, p_draft jsonb)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  lease public.milestone_review_leases;
  context jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('lock-in:milestones:' || p_user_id::text, 0));
  select * into lease from public.milestone_review_leases
  where user_id = p_user_id and token = p_token;
  if not found then return 'stale'; end if;
  delete from public.milestone_review_leases where user_id = p_user_id and token = p_token;
  if p_draft is null then return 'released'; end if;
  if lease.expires_at <= clock_timestamp() then return 'stale'; end if;

  -- Keep a concurrent goal edit ordered with the final save too.
  perform 1 from public.learning_goals where user_id = p_user_id for share;
  context := public.milestone_review_context(p_user_id);
  if context->>'status' <> 'ready' or context->>'anchor' is distinct from lease.anchor
    or context->'goal' is distinct from lease.goal then return 'stale'; end if;

  if p_draft->'approved' is distinct from 'false'::jsonb
    or (p_draft->'predecessors' ? lease.anchor) is not true
    or ((p_draft->'predecessors') <@ (context->'chain')) is not true then
    raise exception 'Expected a pending successor of the reserved milestone' using errcode = '22023';
  end if;

  insert into public.milestone_proposals (user_id, draft)
    values (p_user_id, p_draft - 'approved')
    on conflict (user_id, source_id) do nothing;
  if not found then return 'already_exists'; end if;
  return 'pending_saved';
end;
$$;

revoke all on function public.milestone_review_context(uuid) from public, anon, authenticated, service_role;
revoke all on function public.claim_milestone_review(uuid) from public, anon, authenticated;
revoke all on function public.finish_milestone_review(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.claim_milestone_review(uuid) to service_role;
grant execute on function public.finish_milestone_review(uuid, uuid, jsonb) to service_role;

commit;
