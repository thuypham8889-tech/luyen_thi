drop index if exists public.user_sm2_progress_user_group_key;
create unique index user_sm2_progress_user_group_key
  on public.user_sm2_progress (user_id, question_group_id);

drop index if exists public.user_bookmarks_user_group_key;
create unique index user_bookmarks_user_group_key
  on public.user_bookmarks (user_id, certificate_id, question_group_id);
