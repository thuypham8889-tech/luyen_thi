create extension if not exists pgcrypto;

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_ko text not null,
  name_vi text not null,
  exam_duration_minutes integer not null default 60 check (exam_duration_minutes > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.topics (
  id uuid primary key default gen_random_uuid(),
  certificate_id uuid not null references public.certificates(id) on delete cascade,
  topic_ko text not null,
  topic_vi text,
  constraint topics_certificate_topic_ko_key unique (certificate_id, topic_ko)
);

create table public.question_groups (
  id uuid primary key default gen_random_uuid(),
  certificate_id uuid not null references public.certificates(id) on delete cascade,
  canonical_hash text not null,
  constraint question_groups_certificate_hash_key unique (certificate_id, canonical_hash),
  constraint question_groups_certificate_id_id_key unique (certificate_id, id)
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  certificate_id uuid not null references public.certificates(id) on delete cascade,
  question_group_id uuid not null,
  exam_code text not null,
  topic_ko text not null,
  question_number integer not null check (question_number > 0),
  question_ko text not null,
  question_vi text,
  option_1_ko text not null,
  option_1_vi text,
  option_2_ko text not null,
  option_2_vi text,
  option_3_ko text not null,
  option_3_vi text,
  option_4_ko text not null,
  option_4_vi text,
  correct_option smallint not null check (correct_option between 1 and 4),
  explanation_ko text,
  explanation_vi text,
  constraint questions_certificate_group_fkey
    foreign key (certificate_id, question_group_id)
    references public.question_groups(certificate_id, id) on delete cascade,
  constraint questions_certificate_exam_number_key
    unique (certificate_id, exam_code, question_number)
);

create table public.user_sm2_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  guest_key text,
  question_group_id uuid not null references public.question_groups(id) on delete cascade,
  repetitions integer not null default 0 check (repetitions >= 0),
  interval_days integer not null default 0 check (interval_days >= 0),
  ease_factor numeric(4, 2) not null default 2.50,
  due_at timestamptz not null default now(),
  last_rating text check (last_rating in ('again', 'hard', 'easy')),
  updated_at timestamptz not null default now(),
  constraint user_sm2_progress_single_owner_check
    check ((user_id is not null) <> (guest_key is not null))
);

create unique index user_sm2_progress_user_group_key
  on public.user_sm2_progress (user_id, question_group_id);
create unique index user_sm2_progress_guest_group_key
  on public.user_sm2_progress (guest_key, question_group_id)
  where guest_key is not null;

create table public.user_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  guest_key text,
  certificate_id uuid not null references public.certificates(id) on delete cascade,
  question_group_id uuid not null,
  created_at timestamptz not null default now(),
  constraint user_bookmarks_single_owner_check
    check ((user_id is not null) <> (guest_key is not null)),
  constraint user_bookmarks_certificate_group_fkey
    foreign key (certificate_id, question_group_id)
    references public.question_groups(certificate_id, id) on delete cascade
);

create unique index user_bookmarks_user_group_key
  on public.user_bookmarks (user_id, certificate_id, question_group_id);
create unique index user_bookmarks_guest_group_key
  on public.user_bookmarks (guest_key, certificate_id, question_group_id)
  where guest_key is not null;

create table public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  guest_key text,
  certificate_id uuid not null references public.certificates(id) on delete cascade,
  exam_code text not null,
  total_questions integer not null check (total_questions > 0),
  correct_count integer not null check (correct_count between 0 and total_questions),
  duration_seconds integer not null check (duration_seconds >= 0),
  answers_json jsonb not null,
  submitted_at timestamptz not null default now(),
  constraint exam_attempts_single_owner_check
    check ((user_id is not null) <> (guest_key is not null))
);

create index topics_certificate_id_idx on public.topics (certificate_id);
create index questions_certificate_exam_idx
  on public.questions (certificate_id, exam_code, question_number);
create index questions_certificate_topic_idx
  on public.questions (certificate_id, topic_ko);
create index questions_question_group_id_idx on public.questions (question_group_id);
create index user_sm2_progress_due_at_idx
  on public.user_sm2_progress (due_at) where user_id is not null;
create index user_sm2_progress_guest_due_at_idx
  on public.user_sm2_progress (guest_key, due_at) where guest_key is not null;
create index user_bookmarks_certificate_id_idx on public.user_bookmarks (certificate_id);
create index exam_attempts_user_submitted_at_idx
  on public.exam_attempts (user_id, submitted_at desc) where user_id is not null;
create index exam_attempts_guest_submitted_at_idx
  on public.exam_attempts (guest_key, submitted_at desc) where guest_key is not null;

alter table public.certificates enable row level security;
alter table public.topics enable row level security;
alter table public.question_groups enable row level security;
alter table public.questions enable row level security;
alter table public.user_sm2_progress enable row level security;
alter table public.user_bookmarks enable row level security;
alter table public.exam_attempts enable row level security;

create policy "Anyone can read active certificates"
  on public.certificates for select
  using (is_active);

create policy "Anyone can read topics for active certificates"
  on public.topics for select
  using (exists (
    select 1 from public.certificates c
    where c.id = topics.certificate_id and c.is_active
  ));

create policy "Anyone can read question groups for active certificates"
  on public.question_groups for select
  using (exists (
    select 1 from public.certificates c
    where c.id = question_groups.certificate_id and c.is_active
  ));

create policy "Anyone can read questions for active certificates"
  on public.questions for select
  using (exists (
    select 1 from public.certificates c
    where c.id = questions.certificate_id and c.is_active
  ));

create policy "Users manage their own SM-2 progress"
  on public.user_sm2_progress for all
  to authenticated
  using (user_id = (select auth.uid()) and guest_key is null)
  with check (user_id = (select auth.uid()) and guest_key is null);

create policy "Users manage their own bookmarks"
  on public.user_bookmarks for all
  to authenticated
  using (user_id = (select auth.uid()) and guest_key is null)
  with check (user_id = (select auth.uid()) and guest_key is null);

create policy "Users manage their own exam attempts"
  on public.exam_attempts for all
  to authenticated
  using (user_id = (select auth.uid()) and guest_key is null)
  with check (user_id = (select auth.uid()) and guest_key is null);

grant select on public.certificates, public.topics, public.question_groups, public.questions
  to anon, authenticated;
grant select, insert, update, delete
  on public.user_sm2_progress, public.user_bookmarks, public.exam_attempts
  to authenticated;
grant all on public.certificates, public.topics, public.question_groups, public.questions,
  public.user_sm2_progress, public.user_bookmarks, public.exam_attempts
  to service_role;
