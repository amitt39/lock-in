begin;

create table public.first_job_syllabus (
  position integer primary key check (position > 0),
  topic_id text not null unique,
  title text not null,
  track text not null check (track in ('full-stack', 'dsa')),
  prerequisites text[] not null
);

alter table public.first_job_syllabus enable row level security;
revoke all on public.first_job_syllabus from public, anon, authenticated;

-- These rows mirror data/syllabus.js. The syllabus test checks both catalogs against the source Markdown.
insert into public.first_job_syllabus (position, topic_id, title, track, prerequisites)
select ordinality, topic_id, title, track, prerequisites
from rows from (jsonb_to_recordset($syllabus$
[
  {"topic_id":"fullstack-syllabus-web-basics-html","title":"HTML: document structure, semantic tags, links, images","track":"full-stack","prerequisites":[]},
  {"topic_id":"fullstack-syllabus-web-basics-forms","title":"Forms: input types, labels, native validation, submission","track":"full-stack","prerequisites":["fullstack-syllabus-web-basics-html"]},
  {"topic_id":"fullstack-syllabus-web-basics-accessibility","title":"Accessibility: keyboard use, alt text, focus","track":"full-stack","prerequisites":["fullstack-syllabus-web-basics-forms"]},
  {"topic_id":"fullstack-syllabus-web-basics-css","title":"CSS: selectors, cascade, specificity, box model, units","track":"full-stack","prerequisites":["fullstack-syllabus-web-basics-accessibility"]},
  {"topic_id":"fullstack-syllabus-web-basics-layout","title":"Layout: Flexbox, Grid, positioning, z-index","track":"full-stack","prerequisites":["fullstack-syllabus-web-basics-css"]},
  {"topic_id":"fullstack-syllabus-web-basics-responsive","title":"Responsive: mobile-first, media queries, fluid sizing","track":"full-stack","prerequisites":["fullstack-syllabus-web-basics-layout"]},
  {"topic_id":"fullstack-syllabus-web-basics-tailwind","title":"Tailwind: utilities, breakpoints, dark mode","track":"full-stack","prerequisites":["fullstack-syllabus-web-basics-responsive"]},
  {"topic_id":"fullstack-syllabus-web-basics-build","title":"Build: a responsive page with a validated form","track":"full-stack","prerequisites":["fullstack-syllabus-web-basics-html","fullstack-syllabus-web-basics-forms","fullstack-syllabus-web-basics-accessibility","fullstack-syllabus-web-basics-css","fullstack-syllabus-web-basics-layout","fullstack-syllabus-web-basics-responsive","fullstack-syllabus-web-basics-tailwind"]},
  {"topic_id":"fullstack-syllabus-javascript-types","title":"Types, coercion, == vs ===, value vs reference, shallow and deep copy","track":"full-stack","prerequisites":["fullstack-syllabus-web-basics-build"]},
  {"topic_id":"fullstack-syllabus-javascript-functions","title":"Functions, callbacks, scope, hoisting, closures, this","track":"full-stack","prerequisites":["fullstack-syllabus-javascript-types"]},
  {"topic_id":"fullstack-syllabus-javascript-arrays-objects","title":"Arrays (map, filter, reduce, find, sort), objects, destructuring, spread","track":"full-stack","prerequisites":["fullstack-syllabus-javascript-functions"]},
  {"topic_id":"fullstack-syllabus-javascript-modules","title":"Prototypes, classes, ES modules","track":"full-stack","prerequisites":["fullstack-syllabus-javascript-arrays-objects"]},
  {"topic_id":"fullstack-syllabus-javascript-async","title":"Event loop, promises, async/await, Promise.all","track":"full-stack","prerequisites":["fullstack-syllabus-javascript-modules"]},
  {"topic_id":"fullstack-syllabus-javascript-fetch","title":"fetch, HTTP errors, cancellation, race conditions","track":"full-stack","prerequisites":["fullstack-syllabus-javascript-async"]},
  {"topic_id":"fullstack-syllabus-javascript-dom","title":"DOM, events, bubbling, delegation, storage","track":"full-stack","prerequisites":["fullstack-syllabus-javascript-fetch"]},
  {"topic_id":"fullstack-syllabus-javascript-debounce-throttle","title":"Debounce and throttle","track":"full-stack","prerequisites":["fullstack-syllabus-javascript-dom"]},
  {"topic_id":"fullstack-syllabus-javascript-build","title":"Build: a search box that calls an API and ignores stale results","track":"full-stack","prerequisites":["fullstack-syllabus-javascript-types","fullstack-syllabus-javascript-functions","fullstack-syllabus-javascript-arrays-objects","fullstack-syllabus-javascript-modules","fullstack-syllabus-javascript-async","fullstack-syllabus-javascript-fetch","fullstack-syllabus-javascript-dom","fullstack-syllabus-javascript-debounce-throttle"]},
  {"topic_id":"fullstack-syllabus-tools-typescript-git","title":"Git: commit, branch, merge, rebase, conflicts, pull requests","track":"full-stack","prerequisites":["fullstack-syllabus-javascript-build"]},
  {"topic_id":"fullstack-syllabus-tools-typescript-tools","title":"npm, package.json, DevTools, breakpoints","track":"full-stack","prerequisites":["fullstack-syllabus-tools-typescript-git"]},
  {"topic_id":"fullstack-syllabus-tools-typescript-types","title":"Types, interfaces, unions, narrowing","track":"full-stack","prerequisites":["fullstack-syllabus-tools-typescript-tools"]},
  {"topic_id":"fullstack-syllabus-tools-typescript-generics","title":"Generics, utility types, unknown vs any","track":"full-stack","prerequisites":["fullstack-syllabus-tools-typescript-types"]},
  {"topic_id":"fullstack-syllabus-tools-typescript-build","title":"Build: convert the search app to strict TypeScript","track":"full-stack","prerequisites":["fullstack-syllabus-tools-typescript-git","fullstack-syllabus-tools-typescript-tools","fullstack-syllabus-tools-typescript-types","fullstack-syllabus-tools-typescript-generics"]},
  {"topic_id":"fullstack-syllabus-react-next-components","title":"Components, props, state, lists and keys","track":"full-stack","prerequisites":["fullstack-syllabus-tools-typescript-build"]},
  {"topic_id":"fullstack-syllabus-react-next-effects","title":"Effects, cleanup, refs, custom hooks","track":"full-stack","prerequisites":["fullstack-syllabus-react-next-components"]},
  {"topic_id":"fullstack-syllabus-react-next-forms","title":"Forms, loading, error and empty states","track":"full-stack","prerequisites":["fullstack-syllabus-react-next-effects"]},
  {"topic_id":"fullstack-syllabus-react-next-rendering","title":"Re-rendering and when to memoize","track":"full-stack","prerequisites":["fullstack-syllabus-react-next-forms"]},
  {"topic_id":"fullstack-syllabus-react-next-context-query","title":"Context, TanStack Query","track":"full-stack","prerequisites":["fullstack-syllabus-react-next-rendering"]},
  {"topic_id":"fullstack-syllabus-react-next-next","title":"Next.js: routing, layouts, server and client components, data fetching, caching","track":"full-stack","prerequisites":["fullstack-syllabus-react-next-context-query"]},
  {"topic_id":"fullstack-syllabus-react-next-build","title":"Build: a dashboard with filters and pagination","track":"full-stack","prerequisites":["fullstack-syllabus-react-next-components","fullstack-syllabus-react-next-effects","fullstack-syllabus-react-next-forms","fullstack-syllabus-react-next-rendering","fullstack-syllabus-react-next-context-query","fullstack-syllabus-react-next-next"]},
  {"topic_id":"fullstack-syllabus-backend-http","title":"HTTP: methods, status codes, headers, cookies, CORS","track":"full-stack","prerequisites":["fullstack-syllabus-react-next-build"]},
  {"topic_id":"fullstack-syllabus-backend-node","title":"Node.js: event loop, files, environment variables, streams (basics)","track":"full-stack","prerequisites":["fullstack-syllabus-backend-http"]},
  {"topic_id":"fullstack-syllabus-backend-express","title":"Express: routing, middleware, central error handling","track":"full-stack","prerequisites":["fullstack-syllabus-backend-node"]},
  {"topic_id":"fullstack-syllabus-backend-rest","title":"REST design, pagination, validation with Zod","track":"full-stack","prerequisites":["fullstack-syllabus-backend-express"]},
  {"topic_id":"fullstack-syllabus-backend-build","title":"Build: a CRUD API with validation and errors","track":"full-stack","prerequisites":["fullstack-syllabus-backend-http","fullstack-syllabus-backend-node","fullstack-syllabus-backend-express","fullstack-syllabus-backend-rest"]},
  {"topic_id":"fullstack-syllabus-database-sql","title":"SQL: CRUD, joins, grouping, subqueries, CTEs","track":"full-stack","prerequisites":["fullstack-syllabus-backend-build"]},
  {"topic_id":"fullstack-syllabus-database-schema","title":"Schema design, relationships, keys, constraints, normalization","track":"full-stack","prerequisites":["fullstack-syllabus-database-sql"]},
  {"topic_id":"fullstack-syllabus-database-queries","title":"Indexes, EXPLAIN, transactions, N+1 queries","track":"full-stack","prerequisites":["fullstack-syllabus-database-schema"]},
  {"topic_id":"fullstack-syllabus-database-migrations-orm","title":"Migrations and one ORM (Prisma or Drizzle)","track":"full-stack","prerequisites":["fullstack-syllabus-database-queries"]},
  {"topic_id":"fullstack-syllabus-database-build","title":"Build: connect your API to PostgreSQL","track":"full-stack","prerequisites":["fullstack-syllabus-database-sql","fullstack-syllabus-database-schema","fullstack-syllabus-database-queries","fullstack-syllabus-database-migrations-orm"]},
  {"topic_id":"fullstack-syllabus-auth-security-auth","title":"Password hashing with a library, sessions, JWT, secure cookies, OAuth basics","track":"full-stack","prerequisites":["fullstack-syllabus-database-build"]},
  {"topic_id":"fullstack-syllabus-auth-security-ownership","title":"Roles and ownership checks","track":"full-stack","prerequisites":["fullstack-syllabus-auth-security-auth"]},
  {"topic_id":"fullstack-syllabus-auth-security-security","title":"SQL injection, XSS, CSRF, secrets, rate limiting","track":"full-stack","prerequisites":["fullstack-syllabus-auth-security-ownership"]},
  {"topic_id":"fullstack-syllabus-auth-security-build","title":"Build: users can access only their own data","track":"full-stack","prerequisites":["fullstack-syllabus-auth-security-auth","fullstack-syllabus-auth-security-ownership","fullstack-syllabus-auth-security-security"]},
  {"topic_id":"fullstack-syllabus-shipping-tests","title":"Unit, API and one end-to-end test","track":"full-stack","prerequisites":["fullstack-syllabus-auth-security-build"]},
  {"topic_id":"fullstack-syllabus-shipping-ci","title":"Docker basics, GitHub Actions","track":"full-stack","prerequisites":["fullstack-syllabus-shipping-tests"]},
  {"topic_id":"fullstack-syllabus-shipping-deployment","title":"Deployment, logs, error monitoring, rollback","track":"full-stack","prerequisites":["fullstack-syllabus-shipping-ci"]},
  {"topic_id":"fullstack-syllabus-shipping-build","title":"Build: deploy the full app with tests running in CI","track":"full-stack","prerequisites":["fullstack-syllabus-shipping-tests","fullstack-syllabus-shipping-ci","fullstack-syllabus-shipping-deployment"]},
  {"topic_id":"dsa-time-and-space-complexity-concept-big-o-notation","title":"Big O","track":"dsa","prerequisites":[]},
  {"topic_id":"dsa-syllabus-dsa-collections","title":"Arrays, strings, hashing","track":"dsa","prerequisites":["dsa-time-and-space-complexity-concept-big-o-notation"]},
  {"topic_id":"dsa-syllabus-dsa-search","title":"Two pointers, sliding window, binary search","track":"dsa","prerequisites":["dsa-syllabus-dsa-collections"]},
  {"topic_id":"dsa-syllabus-dsa-linear-structures","title":"Stacks, queues, linked lists","track":"dsa","prerequisites":["dsa-syllabus-dsa-search"]},
  {"topic_id":"dsa-syllabus-dsa-trees-graphs","title":"Recursion, trees, graph BFS and DFS","track":"dsa","prerequisites":["dsa-syllabus-dsa-linear-structures"]},
  {"topic_id":"dsa-syllabus-dsa-heaps-dp","title":"Heaps, basic dynamic programming","track":"dsa","prerequisites":["dsa-syllabus-dsa-trees-graphs"]},
  {"topic_id":"fullstack-syllabus-startup-extras-llm","title":"LLM APIs, streaming, structured output, tool calling, basic RAG","track":"full-stack","prerequisites":["fullstack-syllabus-shipping-build"]},
  {"topic_id":"fullstack-syllabus-startup-extras-system-design","title":"System design basics: caching, queues, load balancing, scaling","track":"full-stack","prerequisites":["fullstack-syllabus-shipping-build","fullstack-syllabus-startup-extras-llm"]}
]
$syllabus$::jsonb) as (topic_id text, title text, track text, prerequisites text[])) with ordinality;

-- Fail the release if a prerequisite is missing, belongs to another track, or comes later.
do $$
begin
  if exists (
    select 1 from public.first_job_syllabus as topic
    cross join lateral unnest(topic.prerequisites) as requirement(id)
    left join public.first_job_syllabus as prior on prior.topic_id = requirement.id
    where prior.position is null or prior.position >= topic.position or prior.track <> topic.track
  ) then
    raise exception 'The syllabus contains an invalid prerequisite';
  end if;
end;
$$;

-- Both entry points stop at the first unchecked item in each track.
create function public.next_syllabus_topics()
returns table (syllabus_position integer, topic_id text, title text, track text)
language sql stable security definer set search_path = ''
as $$
  with checked as materialized (
    select c.topic_id from public.topic_completions as c where c.user_id = (select auth.uid())
  ), next_in_track as (
    select distinct on (s.track) s.*
    from public.first_job_syllabus as s
    where not exists (select 1 from checked where checked.topic_id = s.topic_id)
    order by s.track, s.position
  )
  select next.position, next.topic_id, next.title, next.track
  from next_in_track as next
  where (select auth.uid()) is not null
    and next.prerequisites <@ array(select checked.topic_id from checked)
  order by next.position;
$$;

create function public.open_syllabus_day(p_plan_date date)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
begin
  if account_id is null or p_plan_date is null then
    raise exception 'Invalid daily plan' using errcode = '22023';
  end if;

  -- Serialize against shared checkmarks. Concurrent opens keep the winning checklist.
  perform public.lock_full_stack_progress();
  if exists (select 1 from public.daily_plans where user_id = account_id and plan_date = p_plan_date) then
    return;
  end if;

  insert into public.daily_plans (user_id, plan_date, tasks, news_omitted)
  select account_id, p_plan_date, coalesce(jsonb_agg(jsonb_build_object(
    'slot', topic.track,
    'task', jsonb_build_object('id', topic.topic_id, 'topicId', topic.topic_id, 'title', topic.title),
    'required', true
  ) order by topic.syllabus_position), '[]'::jsonb), true
  from public.next_syllabus_topics() as topic
  on conflict (user_id, plan_date) do nothing;
end;
$$;

-- Older Render instances can still open a checklist during the release.
create or replace function public.save_agent_daily_plan(p_plan_date date, p_tasks jsonb, p_story jsonb)
returns void
language sql security definer set search_path = ''
as $$
  select public.open_syllabus_day(p_plan_date);
$$;

create or replace function public.fetch_daily_extras(p_plan_date date, p_expected_count integer, p_time_zone text, p_track text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  plan public.daily_plans%rowtype;
  checked_topics text[];
  count_before integer;
  next_position integer;
  candidate text;
begin
  if account_id is null then
    raise exception 'Sign in to fetch extras' using errcode = '42501';
  end if;
  if p_track is null or p_track not in ('full-stack', 'dsa') then
    raise exception 'Unknown extras track' using errcode = '22023';
  end if;
  if p_plan_date is null or p_expected_count is null or p_expected_count < 0 or p_time_zone is null
    or p_plan_date <> public.learning_plan_date(statement_timestamp(), p_time_zone) then
    raise exception 'Extras require the current learning day' using errcode = '22023';
  end if;

  select * into plan from public.daily_plans
    where user_id = account_id and plan_date = p_plan_date
    for update;
  if not found then
    raise exception 'No daily checklist' using errcode = '22023';
  end if;

  -- Match Return's per-day lock, then take the same account lock as checkmark writes.
  perform public.lock_full_stack_progress();
  select coalesce(array_agg(topic_id), '{}') into checked_topics
    from public.topic_completions where user_id = account_id;
  select count(*) into count_before
    from public.daily_full_stack_extras where user_id = account_id and plan_date = p_plan_date and track = p_track;

  if count_before <> p_expected_count or exists (
    select 1 from public.daily_full_stack_extras
    where user_id = account_id and plan_date = p_plan_date and track = p_track
      and not topic_id = any(checked_topics)
  ) then return; end if;

  if (not plan.news_omitted and exists (
    select 1 from public.daily_tech_news
    where user_id = account_id and news_date = p_plan_date and not is_read
  )) or exists (
    select 1 from jsonb_array_elements(plan.tasks) as task(entry)
    where entry->'required' is distinct from 'false'::jsonb
      and (case when entry->'task'->>'topicId' is not null
        then entry->'task'->>'topicId' = any(checked_topics)
        else exists (
          select 1 from public.daily_task_completions as done
          where done.user_id = account_id and done.plan_date = p_plan_date
            and done.slot = entry->>'slot' and done.task_id = entry->'task'->>'id'
        )
      end) is not true
  ) then
    raise exception 'Finish the required checklist first' using errcode = '22023';
  end if;

  select topic_id into candidate from public.next_syllabus_topics() where track = p_track;
  if candidate is null or exists (
    select 1 from jsonb_array_elements(plan.tasks) as task(entry)
    where coalesce(entry->'task'->>'topicId', entry->'task'->>'id') = candidate
  ) then return; end if;

  select coalesce(max(position), 0) + 1 into next_position
    from public.daily_full_stack_extras where user_id = account_id and plan_date = p_plan_date;
  insert into public.daily_full_stack_extras (user_id, plan_date, position, batch_start, topic_id, time_zone, track)
  values (account_id, p_plan_date, next_position, next_position, candidate, p_time_zone, p_track);
end;
$$;

revoke all on function public.next_syllabus_topics(), public.open_syllabus_day(date) from public, anon, authenticated;
grant execute on function public.next_syllabus_topics(), public.open_syllabus_day(date) to authenticated;

-- Preserve account data while removing all proposal and reviewer write endpoints.
drop function public.claim_milestone_review(uuid);
drop function public.finish_milestone_review(uuid, uuid, jsonb);
drop function public.milestone_review_context(uuid);
drop function public.import_milestone_proposal(jsonb);
drop function public.approve_milestone_proposal(uuid);
revoke insert, update on public.milestone_proposals from public, anon, authenticated, service_role;
revoke insert, update on public.milestone_review_leases from public, anon, authenticated, service_role;
revoke insert, update on public.learning_goals from public, anon, authenticated, service_role;

commit;
