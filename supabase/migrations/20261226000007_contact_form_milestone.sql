begin;

-- Replace only the first milestone in the catalog. Move later steps from the
-- end first to keep positions unique. Saved assignments have their own order.
delete from public.full_stack_extra_steps where position <= 7;

do $$
declare
  old_position integer;
begin
  for old_position in
    select position from public.full_stack_extra_steps order by position desc
  loop
    update public.full_stack_extra_steps set position = old_position + 2
      where position = old_position;
  end loop;
end;
$$;

insert into public.full_stack_extra_steps (position, topic_id, prerequisites, prerequisite_only) values
  (1, 'fullstack-html-concept-introduction-to-html', '{}', false),
  (2, 'fullstack-html-concept-html-document-structure', array['fullstack-html-concept-introduction-to-html'], false),
  (3, 'fullstack-html-concept-attributes', array['fullstack-html-concept-introduction-to-html'], false),
  (4, 'fullstack-html-concept-forms', array['fullstack-html-concept-html-document-structure', 'fullstack-html-concept-attributes'], false),
  (5, 'fullstack-html-concept-input-types', array['fullstack-html-concept-forms'], false),
  (6, 'fullstack-html-concept-labels', array['fullstack-html-concept-forms'], false),
  (7, 'fullstack-html-concept-form-submission', array['fullstack-html-concept-forms'], false),
  (8, 'fullstack-html-concept-native-form-validation', array['fullstack-html-concept-input-types', 'fullstack-html-concept-form-submission'], false),
  (9, 'fullstack-html-exercise-build-a-contact-form-with-native-validation', array['fullstack-html-concept-labels', 'fullstack-html-concept-native-form-validation'], false);

create or replace function public.fetch_daily_full_stack_extras(p_plan_date date, p_expected_count integer, p_time_zone text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  contact_form constant text := 'fullstack-html-exercise-build-a-contact-form-with-native-validation';
  plan public.daily_plans%rowtype;
  checked_topics text[];
  checklist_ids text[];
  existing_ids text[];
  news_read boolean;
  latest_batch integer;
  candidate record;
  count_before integer;
  added integer := 0;
begin
  if account_id is null then
    raise exception 'Sign in to fetch extras' using errcode = '42501';
  end if;
  if p_plan_date is null or p_expected_count is null or p_expected_count < 0 or p_time_zone is null
    or p_plan_date <> (statement_timestamp() at time zone p_time_zone)::date then
    raise exception 'Extras require the current local date' using errcode = '22023';
  end if;

  -- Serialize requests for this account and date without altering the required checklist.
  select * into plan from public.daily_plans
    where user_id = account_id and plan_date = p_plan_date
    for update;
  if not found then
    raise exception 'No daily checklist' using errcode = '22023';
  end if;

  select coalesce(array_agg(topic_id), '{}') into checked_topics
    from public.topic_completions where user_id = account_id;
  select coalesce(array_agg(topic_id order by position), '{}'), max(batch_start) into existing_ids, latest_batch
    from public.daily_full_stack_extras where user_id = account_id and plan_date = p_plan_date;
  count_before := cardinality(existing_ids);

  -- A stale click gets the current list on reload, even if that batch is already checked.
  if count_before <> p_expected_count or exists (
    select 1 from public.daily_full_stack_extras
    where user_id = account_id and plan_date = p_plan_date and batch_start = latest_batch
      and not topic_id = any(checked_topics)
  ) then return; end if;

  if not plan.news_omitted then
    select is_read into news_read from public.daily_tech_news
      where user_id = account_id and news_date = p_plan_date;
  end if;

  if (news_read is null and not exists (
      select 1 from jsonb_array_elements(plan.tasks) as task(entry)
        where entry->'required' is distinct from 'false'::jsonb
    )) or news_read is false or exists (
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

  -- Older checklists can store entries with only a task ID. Exclude both forms.
  select coalesce(array_agg(coalesce(entry->'task'->>'topicId', entry->'task'->>'id')), '{}')
    into checklist_ids
    from jsonb_array_elements(plan.tasks) as task(entry)
    where coalesce(entry->'task'->>'topicId', entry->'task'->>'id') is not null;

  for candidate in
    select topic_id, prerequisites from public.full_stack_extra_steps
      where not prerequisite_only
        -- Cap the candidate list even if the unchecked exercise is already on Today.
        and (contact_form = any(checked_topics) or position <= (
          select position from public.full_stack_extra_steps where topic_id = contact_form
        ))
        and not topic_id = any(checked_topics || checklist_ids || existing_ids)
      order by position
  loop
    exit when not candidate.prerequisites <@ checked_topics;
    added := added + 1;
    insert into public.daily_full_stack_extras (user_id, plan_date, position, batch_start, topic_id, time_zone)
    values (account_id, p_plan_date, count_before + added, count_before + 1, candidate.topic_id, p_time_zone);
    exit when added = 4;
  end loop;
end;
$$;

revoke all on function public.fetch_daily_full_stack_extras(date, integer, text) from public, anon, authenticated;
grant execute on function public.fetch_daily_full_stack_extras(date, integer, text) to authenticated;

commit;
