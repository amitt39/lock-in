-- Read-only checks for the cutoff and preservation of midnight-based completions.
do $$
begin
  if public.learning_plan_date('2026-12-31 22:29:59+00', 'Asia/Kolkata') <> date '2026-12-31'
    or public.learning_plan_date('2026-12-31 22:30:00+00', 'Asia/Kolkata') <> date '2027-01-01'
    or public.learning_plan_date('2026-12-31 22:29:59+00', 'Asia/Kolkata', 0) <> date '2027-01-01'
    or public.learning_plan_date('2027-03-14 07:30:00+00', 'America/New_York') <> date '2027-03-13'
    or public.learning_plan_date('2027-03-14 08:00:00+00', 'America/New_York') <> date '2027-03-14'
  then
    raise exception 'Invalid learning day around the cutoff';
  end if;
end;
$$;
