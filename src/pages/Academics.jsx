-- Run in Supabase: SQL Editor > New query.
-- STEP 1. Run ONLY this query first, and read the result.
select tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public' and tablename in ('marks', 'exams')
order by tablename, policyname;

-- Policies are cumulative: if an old policy lets every signed-in user read or
-- change marks or exams, the rules below cannot stop it. Drop any such policy, e.g.
--   drop policy "the old policy name" on public.marks;
-- STEP 2. Then run everything below.

alter table public.marks enable row level security;
alter table public.exams enable row level security;

-- Marks: a student reads only their own; admin and teachers read all
drop policy if exists marks_read on public.marks;
create policy marks_read on public.marks for select to authenticated using (
  exists (select 1 from public.school_memberships m where m.user_id = auth.uid()
    and m.school_id = marks.school_id and m.role::text in ('admin','teacher'))
  or exists (select 1 from public.students s where s.id = marks.student_id
    and s.auth_user_id = auth.uid()));

-- Marks: only admin and teachers can add, change or delete
drop policy if exists marks_write on public.marks;
create policy marks_write on public.marks for all to authenticated using (
  exists (select 1 from public.school_memberships m where m.user_id = auth.uid()
    and m.school_id = marks.school_id and m.role::text in ('admin','teacher')))
with check (
  exists (select 1 from public.school_memberships m where m.user_id = auth.uid()
    and m.school_id = marks.school_id and m.role::text in ('admin','teacher')));

-- Exams: staff and students of the school can read; only admin and teachers can manage
drop policy if exists exams_read on public.exams;
create policy exams_read on public.exams for select to authenticated using (
  exists (select 1 from public.school_memberships m where m.user_id = auth.uid() and m.school_id = exams.school_id)
  or exists (select 1 from public.students s where s.auth_user_id = auth.uid() and s.school_id = exams.school_id));

drop policy if exists exams_write on public.exams;
create policy exams_write on public.exams for all to authenticated using (
  exists (select 1 from public.school_memberships m where m.user_id = auth.uid()
    and m.school_id = exams.school_id and m.role::text in ('admin','teacher')))
with check (
  exists (select 1 from public.school_memberships m where m.user_id = auth.uid()
    and m.school_id = exams.school_id and m.role::text in ('admin','teacher')));

-- STEP 3 (test): sign in as the student. You should see only your own marks,
-- and an attempt to create an exam or a mark should be refused.
