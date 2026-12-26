begin;

-- Store the reviewed text and ordered steps together. Only the approval timestamp can change.
create table public.milestone_proposals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  draft jsonb not null,
  source_id text generated always as (draft->>'id') stored not null,
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  status text generated always as (
    case when approved_at is null then 'pending' else 'approved' end
  ) stored,
  unique (user_id, source_id),
  check (btrim(source_id) <> '' and not (draft ? 'approved')),
  check ((
    jsonb_typeof(draft->'predecessors') = 'array' and
    jsonb_typeof(draft->'steps') = 'array' and
    draft->'steps'->-1->>'topicId' = draft->>'completionExercise'
  ) is true)
);

alter table public.milestone_proposals enable row level security;
revoke all on public.milestone_proposals from public, anon, authenticated;
grant select on public.milestone_proposals to authenticated;

create policy "Read own milestone proposals"
  on public.milestone_proposals for select to authenticated
  using ((select auth.uid()) = user_id);

create function public.import_milestone_proposal(p_draft jsonb)
returns public.milestone_proposals
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  proposal public.milestone_proposals;
  field text;
begin
  if account_id is null then
    raise exception 'Sign in to import a proposal' using errcode = '42501';
  end if;
  if p_draft->'approved' is distinct from 'false'::jsonb then
    raise exception 'Import a pending draft' using errcode = '22023';
  end if;
  foreach field in array array['id','title','outcome','why','practicalExercise','stoppingCondition','completionExercise']
  loop
    if jsonb_typeof(p_draft->field) is distinct from 'string' or btrim(p_draft->>field) = '' then
      raise exception 'Missing proposal field %', field using errcode = '22023';
    end if;
  end loop;
  if exists (select from jsonb_array_elements(p_draft->'predecessors') predecessor
      where jsonb_typeof(predecessor) <> 'string')
    or exists (select from jsonb_array_elements(p_draft->'steps') step
      where jsonb_typeof(step->'topicId') is distinct from 'string'
        or jsonb_typeof(step->'prerequisites') is distinct from 'array'
        or exists (select from jsonb_array_elements(step->'prerequisites') prerequisite
          where jsonb_typeof(prerequisite) <> 'string')) then
    raise exception 'Invalid proposal steps or predecessors' using errcode = '22023';
  end if;

  if p_draft->>'completionExercise' = 'fullstack-node-js-exercise-create-an-http-server-without-express'
    and not ((p_draft->'steps'->-1->'prerequisites') ? 'fullstack-javascript-fundamentals-concept-functions') then
    raise exception 'The server exercise requires Functions' using errcode = '22023';
  end if;

  -- A concurrent import or an old retry must never replace reviewed content or reset approval.
  insert into public.milestone_proposals (user_id, draft)
    values (account_id, p_draft - 'approved')
    on conflict (user_id, source_id) do nothing
    returning * into proposal;
  if not found then
    select * into strict proposal from public.milestone_proposals
      where user_id = account_id and source_id = p_draft->>'id';
    if proposal.draft is distinct from (p_draft - 'approved') then
      raise exception 'This proposal ID already has different content' using errcode = '22023';
    end if;
  end if;
  return proposal;
end;
$$;

create function public.approve_milestone_proposal(p_proposal_id uuid)
returns public.milestone_proposals
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  proposal public.milestone_proposals;
begin
  if account_id is null then
    raise exception 'Sign in to approve a proposal' using errcode = '42501';
  end if;

  update public.milestone_proposals set approved_at = statement_timestamp()
    where user_id = account_id and id = p_proposal_id and approved_at is null
    returning * into proposal;
  if not found then
    select * into proposal from public.milestone_proposals
      where user_id = account_id and id = p_proposal_id;
    if not found then
      raise exception 'Proposal unavailable' using errcode = '22023';
    end if;
  end if;
  return proposal;
end;
$$;

revoke all on function public.import_milestone_proposal(jsonb) from public, anon, authenticated;
revoke all on function public.approve_milestone_proposal(uuid) from public, anon, authenticated;
grant execute on function public.import_milestone_proposal(jsonb) to authenticated;
grant execute on function public.approve_milestone_proposal(uuid) to authenticated;

commit;
