begin;

create function public.replace_daily_release_news(
  p_date date,
  p_story_id text,
  p_story jsonb
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
begin
  if account_id is null
     or (jsonb_typeof(p_story) = 'object'
         and p_story_id = p_story->>'id'
         and p_story_id ~ '^article-[A-Za-z0-9_-]+$'
         and p_story->>'url' like 'https://%') is not true then
    return false;
  end if;

  update public.daily_tech_news
  set story_id = p_story_id, story = p_story, is_read = false
  where user_id = account_id
    and news_date = p_date
    and story_id not like 'article-%'
    and story->>'url' ~ '^https://github[.]com/[^/]+/[^/]+/releases/tag/';

  return found;
end;
$$;

revoke all on function public.replace_daily_release_news(date, text, jsonb) from public, anon, authenticated;
grant execute on function public.replace_daily_release_news(date, text, jsonb) to authenticated;

commit;
