-- Run against a disposable database with the learning_goals migration applied.
begin;

insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000601'),
  ('00000000-0000-4000-8000-000000000602');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000601';

do $$
begin
  if exists (select from public.learning_goals) then raise exception 'Unexpected default goal'; end if;
  if has_table_privilege('anon', 'public.learning_goals', 'select,insert,update,delete') then
    raise exception 'Anonymous access granted';
  end if;
end;
$$;

insert into public.learning_goals (user_id, target_role, primary_goal)
  values (auth.uid(), 'Junior Full-Stack Developer', 'Become employable as early as possible');

-- Match the client upsert, including the user_id PostgREST sends on conflict.
insert into public.learning_goals (user_id, target_role, primary_goal, target_date)
  values (auth.uid(), 'Web developer', 'Build a portfolio', '2027-04-15')
  on conflict (user_id) do update set user_id = excluded.user_id, target_role = excluded.target_role,
    primary_goal = excluded.primary_goal, target_date = excluded.target_date;

do $$
begin
  if (select count(*) from public.learning_goals) <> 1 or not exists (
    select from public.learning_goals where target_role = 'Web developer' and target_date = date '2027-04-15'
  ) then raise exception 'Goal was not updated in place'; end if;

  begin
    update public.learning_goals set primary_goal = E' \t\n';
    raise exception 'Blank goal accepted';
  exception when check_violation then null;
  end;
  update public.learning_goals set target_date = null;
  begin
    update public.learning_goals set user_id = '00000000-0000-4000-8000-000000000602';
    raise exception 'Account transfer allowed';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000602';

do $$
declare
  other_id constant uuid := '00000000-0000-4000-8000-000000000601';
begin
  if exists (select from public.learning_goals) then raise exception 'Cross-account read allowed'; end if;

  update public.learning_goals set target_role = 'Changed' where user_id = other_id;
  if found then raise exception 'Cross-account edit allowed'; end if;

  begin
    insert into public.learning_goals (user_id, target_role, primary_goal)
      values (other_id, 'Changed', 'Changed')
      on conflict (user_id) do update set target_role = excluded.target_role;
    raise exception 'Cross-account upsert allowed';
  exception when insufficient_privilege then null;
  end;

  insert into public.learning_goals (user_id, target_role, primary_goal)
    values (auth.uid(), 'Second role', 'Second goal');
  if (select count(*) from public.learning_goals) <> 1 then raise exception 'Expected one own goal'; end if;
end;
$$;

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000601';
do $$
begin
  if (select count(*) from public.learning_goals) <> 1 or not exists (
    select from public.learning_goals where target_role = 'Web developer'
      and primary_goal = 'Build a portfolio' and target_date is null
  ) then raise exception 'Original account goal changed'; end if;
end;
$$;

rollback;
