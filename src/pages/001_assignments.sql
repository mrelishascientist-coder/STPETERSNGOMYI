-- Run once in the Supabase SQL editor.
-- Staff = anyone with a row in school_memberships. Students = students.auth_user_id.

create table if not exists public.assignments (
  id           uuid primary key default gen_random_uuid(),
  school_id    uuid not null references public.schools(id),
  class_id     uuid not null references public.classes(id),
  subject_id   uuid references public.subjects(id),
  title        text not null,
  instructions text,
  due_date     date,
  link_url     text,
  created_by   uuid not null default auth.uid(),
  created_at   timestamptz not null default now()
);

create index if not exists assignments_class_idx on public.assignments (class_id, due_date);

alter table public.assignments enable row level security;

create policy "staff read assignments" on public.assignments
  for select using (
    school_id in (select school_id from public.school_memberships where user_id = auth.uid())
  );

create policy "students read own class assignments" on public.assignments
  for select using (
    class_id in (select class_id from public.students where auth_user_id = auth.uid())
  );

create policy "staff create assignments" on public.assignments
  for insert with check (
    created_by = auth.uid()
    and school_id in (select school_id from public.school_memberships where user_id = auth.uid())
  );

create policy "owner edits assignments" on public.assignments
  for update using (created_by = auth.uid());

create policy "owner deletes assignments" on public.assignments
  for delete using (created_by = auth.uid());
