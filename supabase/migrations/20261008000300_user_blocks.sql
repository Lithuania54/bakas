-- Blocking (App Store guideline 1.2): a signed-in person can block another commenter, after which
-- that author's comments disappear for them everywhere. Reports still go to the moderation counter.

create table public.user_blocks (
  blocker     uuid not null default auth.uid() references auth.users on delete cascade,
  blocked     uuid not null references auth.users on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
alter table public.user_blocks enable row level security;
create policy "own blocks" on public.user_blocks for all to authenticated
  using (blocker = (select auth.uid())) with check (blocker = (select auth.uid()));

drop policy "read visible comments" on public.comments;
create policy "read visible comments" on public.comments for select to anon, authenticated using (
  (not hidden or user_id = (select auth.uid()))
  and not exists (select 1 from public.user_blocks b where b.blocker = (select auth.uid()) and b.blocked = comments.user_id)
);
