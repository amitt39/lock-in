\set ON_ERROR_STOP on
begin;

insert into auth.users(id) values
  ('00000000-0000-4000-8000-000000000561'),
  ('00000000-0000-4000-8000-000000000562');
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000561';

create function pg_temp.learning_today() returns date language sql stable as $$
  select public.learning_plan_date(statement_timestamp(), 'Asia/Kolkata')
$$;

set local role authenticated;
do $$
declare
  today constant date := pg_temp.learning_today();
  html constant text := 'fullstack-html-concept-introduction-to-html';
  variables constant text := 'dsa-programming-fundamentals-concept-variables-and-constants';
  data_types constant text := 'dsa-programming-fundamentals-concept-primitive-and-non-primitive-data-types';
  cast_types constant text := 'dsa-programming-fundamentals-concept-type-conversion-and-type-casting';
  first_assignment uuid;
  replacement uuid;
begin
  if has_function_privilege('anon', 'public.fetch_daily_extras(date,integer,text,text)', 'execute') then
    raise exception 'Anonymous fetch is enabled';
  end if;
  perform public.save_agent_daily_plan(today, jsonb_build_array(
    jsonb_build_object('slot','full-stack','required',true,'task',jsonb_build_object('id',html,'topicId',html,'title','HTML')),
    jsonb_build_object('slot','dsa','required',true,'task',jsonb_build_object('id',variables,'topicId',variables,'title','DSA'))
  ), null);
  insert into public.topic_completions (user_id,topic_id) values (auth.uid(),html);
  begin
    perform public.fetch_daily_extras(today,0,'Asia/Kolkata','dsa');
    raise exception 'DSA extras bypassed required checklist';
  exception when invalid_parameter_value then null;
  end;
  insert into public.topic_completions (user_id,topic_id) values (auth.uid(),variables);

  perform public.fetch_daily_full_stack_extras(today,0,'Asia/Kolkata');
  perform public.fetch_daily_extras(today,0,'Asia/Kolkata','dsa');
  select assignment_id into strict first_assignment from public.read_daily_extras(array[today])
    where track='dsa' and topic_id=data_types;
  if exists (select 1 from public.read_daily_full_stack_extras(array[today]) where topic_id=data_types) then
    raise exception 'Legacy client saw an unknown DSA assignment';
  end if;
  perform public.fetch_daily_extras(today,0,'Asia/Kolkata','dsa');
  perform public.fetch_daily_extras(today,1,'Asia/Kolkata','dsa');
  if (select count(*) from public.read_daily_extras(array[today]) where track='dsa') <> 1 then
    raise exception 'Stale retry or unfinished DSA extra duplicated the batch';
  end if;
  perform 1 from public.return_daily_extra(today,first_assignment);
  perform public.fetch_daily_extras(today,0,'Asia/Kolkata','dsa');
  select assignment_id into strict replacement from public.read_daily_extras(array[today])
    where track='dsa' and topic_id=data_types;
  if first_assignment = replacement then raise exception 'Refetch reused the assignment'; end if;
  perform 1 from public.return_daily_extra(today,first_assignment);
  if not exists (select 1 from public.read_daily_extras(array[today]) where assignment_id=replacement) then
    raise exception 'Stale return deleted a replacement';
  end if;
  insert into public.topic_completions (user_id,topic_id) values (auth.uid(),data_types);
  perform public.fetch_daily_extras(today,1,'Asia/Kolkata','dsa');
  if not exists (select 1 from public.read_daily_extras(array[today]) where topic_id=cast_types and track='dsa') then
    raise exception 'Next DSA concept is missing';
  end if;
  perform 1 from public.return_daily_extra(today,replacement);
  if exists (select 1 from public.topic_completions where topic_id=data_types)
    or (select count(*) from public.read_daily_extras(array[today]) where track='dsa') <> 1
    or (select count(*) from public.read_daily_extras(array[today]) where track='full-stack') <> 2 then
    raise exception 'Return affected the wrong assignments or failed to clear the shared checkmark';
  end if;
end;
$$;

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000562';
do $$
begin
  if exists (select 1 from public.read_daily_extras(array[pg_temp.learning_today()])) then
    raise exception 'Another account''s extras were visible';
  end if;
end;
$$;
rollback;
