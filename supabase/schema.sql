-- Crystal People (Lite) — Supabase Schema & Seed Data
-- Run this entire script in your Supabase Project -> SQL Editor

create extension if not exists pgcrypto;

-- 1. Employees table (1 Manager + 20 Team Members)
create table if not exists public.employees (
  id text primary key,
  name text not null,
  email text unique not null,
  role text not null check (role in ('manager', 'employee')),
  department text not null,
  title text not null,
  created_at timestamptz not null default now()
);

-- 2. Reviews table (One row per monthly review)
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  employee_id text not null references public.employees(id) on delete cascade,
  reviewer_id text not null references public.employees(id),
  review_month text not null check (review_month ~ '^\d{4}-\d{2}$'),
  output_quality int not null check (output_quality between 1 and 5),
  attendance int not null check (attendance between 1 and 5),
  teamwork int not null check (teamwork between 1 and 5),
  overall_score numeric(3,2) generated always as (round(((output_quality + attendance + teamwork)::numeric / 3.0), 2)) stored,
  comment text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint unique_employee_month unique (employee_id, review_month)
);

create index if not exists idx_reviews_employee_month on public.reviews (employee_id, review_month desc);
create index if not exists idx_reviews_month on public.reviews (review_month);

-- Prototype RLS policies (hardcoded login prototype; replace with Supabase Auth UID checks in production)
alter table public.employees enable row level security;
alter table public.reviews enable row level security;

drop policy if exists "Prototype allow all on employees" on public.employees;
create policy "Prototype allow all on employees"
  on public.employees for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Prototype allow all on reviews" on public.reviews;
create policy "Prototype allow all on reviews"
  on public.reviews for all
  to anon, authenticated
  using (true)
  with check (true);

-- Grant table permissions for Supabase Data API (anon & authenticated roles)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.employees to anon, authenticated;
grant select, insert, update, delete on table public.reviews to anon, authenticated;

-- 3. Seed 1 Manager + 20 Employees
insert into public.employees (id, name, email, role, department, title) values
  ('mgr-01', 'Vikram Mehta', 'vikram.mehta@crystalgroup.in', 'manager', 'Leadership', 'Team Manager'),
  ('emp-01', 'Aarav Sharma', 'aarav.sharma@crystalgroup.in', 'employee', 'Engineering', 'Frontend Engineer'),
  ('emp-02', 'Priya Nair', 'priya.nair@crystalgroup.in', 'employee', 'Engineering', 'Backend Engineer'),
  ('emp-03', 'Rohan Verma', 'rohan.verma@crystalgroup.in', 'employee', 'Engineering', 'Full Stack Engineer'),
  ('emp-04', 'Ananya Iyer', 'ananya.iyer@crystalgroup.in', 'employee', 'Product', 'Product Analyst'),
  ('emp-05', 'Kabir Malhotra', 'kabir.malhotra@crystalgroup.in', 'employee', 'Design', 'UI/UX Designer'),
  ('emp-06', 'Sneha Kulkarni', 'sneha.kulkarni@crystalgroup.in', 'employee', 'Engineering', 'QA Engineer'),
  ('emp-07', 'Devansh Patel', 'devansh.patel@crystalgroup.in', 'employee', 'Operations', 'Operations Specialist'),
  ('emp-08', 'Meera Krishnan', 'meera.krishnan@crystalgroup.in', 'employee', 'Product', 'Associate PM'),
  ('emp-09', 'Arjun Reddy', 'arjun.reddy@crystalgroup.in', 'employee', 'Engineering', 'DevOps Engineer'),
  ('emp-10', 'Ishita Chatterjee', 'ishita.chatterjee@crystalgroup.in', 'employee', 'Design', 'Brand Designer'),
  ('emp-11', 'Siddharth Joshi', 'siddharth.joshi@crystalgroup.in', 'employee', 'Sales', 'Account Executive'),
  ('emp-12', 'Neha Kapoor', 'neha.kapoor@crystalgroup.in', 'employee', 'Sales', 'Customer Success Lead'),
  ('emp-13', 'Karan Singhania', 'karan.singhania@crystalgroup.in', 'employee', 'Operations', 'Supply Coordinator'),
  ('emp-14', 'Divya Menon', 'divya.menon@crystalgroup.in', 'employee', 'Engineering', 'Mobile Engineer'),
  ('emp-15', 'Rahul Deshmukh', 'rahul.deshmukh@crystalgroup.in', 'employee', 'Engineering', 'Data Engineer'),
  ('emp-16', 'Tanvi Bansal', 'tanvi.bansal@crystalgroup.in', 'employee', 'Product', 'Growth Analyst'),
  ('emp-17', 'Nikhil Agarwal', 'nikhil.agarwal@crystalgroup.in', 'employee', 'Operations', 'Finance Associate'),
  ('emp-18', 'Pooja Bhatt', 'pooja.bhatt@crystalgroup.in', 'employee', 'Design', 'Motion Designer'),
  ('emp-19', 'Aditya Saxena', 'aditya.saxena@crystalgroup.in', 'employee', 'Sales', 'Business Development'),
  ('emp-20', 'Riya Ghosh', 'riya.ghosh@crystalgroup.in', 'employee', 'Engineering', 'Platform Engineer')
on conflict (id) do nothing;

-- 4. Seed realistic monthly reviews across Sep, Oct, Nov, and partial Dec 2026
insert into public.reviews (employee_id, reviewer_id, review_month, output_quality, attendance, teamwork, comment, created_at) values
  -- Aarav Sharma (emp-01) - clear upward growth story
  ('emp-01', 'mgr-01', '2026-09', 3, 4, 4, 'Delivered the client dashboard components on schedule, though PR review turnaround took extra iterations due to missing edge-case tests.', '2026-09-29T11:30:00Z'),
  ('emp-01', 'mgr-01', '2026-10', 4, 4, 5, 'Noticeable improvement in code modularity and unit test coverage. Helped onboard two new teammates during sprint planning.', '2026-10-30T14:15:00Z'),
  ('emp-01', 'mgr-01', '2026-11', 5, 5, 5, 'Owned the checkout performance refactor end-to-end and cut page load latency by 35%. Consistently punctual and proactive in cross-team syncs.', '2026-11-29T16:40:00Z'),

  -- Priya Nair (emp-02) - strong output, minor attendance dip in Nov
  ('emp-02', 'mgr-01', '2026-09', 5, 5, 4, 'Architected the billing webhook retries cleanly with zero production incidents.', '2026-09-29T12:00:00Z'),
  ('emp-02', 'mgr-01', '2026-10', 5, 4, 4, 'Maintained high API reliability through peak traffic. Could share architectural decisions earlier in design docs.', '2026-10-30T15:00:00Z'),
  ('emp-02', 'mgr-01', '2026-11', 5, 3, 4, 'Output quality remained top-tier, but missed three morning standups without prior notice. Let us sync on schedule balance.', '2026-11-30T10:20:00Z'),
  ('emp-02', 'mgr-01', '2026-12', 5, 5, 5, 'Back to 100% standup attendance and led the Postgres indexing migration smoothly ahead of freeze.', '2026-12-15T11:10:00Z'),

  -- Rohan Verma (emp-03)
  ('emp-03', 'mgr-01', '2026-10', 3, 3, 4, 'Completed assigned tickets reliably, though two features required hotfixes after QA sign-off.', '2026-10-29T13:00:00Z'),
  ('emp-03', 'mgr-01', '2026-11', 4, 4, 4, 'Stronger pre-merge checklist discipline this month. Collaborated well with Design on responsive states.', '2026-11-29T17:00:00Z'),

  -- Ananya Iyer (emp-04)
  ('emp-04', 'mgr-01', '2026-09', 4, 5, 5, 'Cohort funnel analysis directly shaped Q4 roadmap priorities. Very responsive partner to Engineering.', '2026-09-28T10:00:00Z'),
  ('emp-04', 'mgr-01', '2026-10', 4, 5, 4, 'Accurate weekly metrics reporting. Would love to see deeper root-cause hypotheses in retention decks.', '2026-10-29T16:20:00Z'),
  ('emp-04', 'mgr-01', '2026-11', 5, 5, 5, 'Delivered crisp experiment readouts and ran two insightful customer interview synthesis sessions.', '2026-11-30T15:45:00Z'),
  ('emp-04', 'mgr-01', '2026-12', 5, 5, 5, 'Built the self-serve KPI tracker ahead of board review with zero data discrepancies.', '2026-12-14T09:30:00Z'),

  -- Kabir Malhotra (emp-05)
  ('emp-05', 'mgr-01', '2026-10', 4, 4, 3, 'Clean Figma component library updates, though late handoffs compressed engineering buffer time.', '2026-10-30T11:45:00Z'),
  ('emp-05', 'mgr-01', '2026-11', 4, 5, 4, 'Shared specs 48 hours before sprint kickoffs, making dev handoff noticeably smoother.', '2026-11-29T12:30:00Z'),
  ('emp-05', 'mgr-01', '2026-12', 5, 5, 5, 'Redesigned the onboarding flow with strong usability test scores and paired closely with frontend devs.', '2026-12-15T14:00:00Z'),

  -- Sneha Kulkarni (emp-06)
  ('emp-06', 'mgr-01', '2026-10', 5, 5, 5, 'Caught three critical edge-case regressions before release and automated 18 smoke tests.', '2026-10-29T17:10:00Z'),
  ('emp-06', 'mgr-01', '2026-11', 5, 5, 5, 'Reduced regression cycle from 2 days to 5 hours via Playwright CI integration.', '2026-11-30T16:00:00Z'),

  -- Devansh Patel (emp-07)
  ('emp-07', 'mgr-01', '2026-10', 3, 4, 4, 'Handled daily vendor escalations calmly, though SOP documentation fell behind.', '2026-10-30T10:15:00Z'),
  ('emp-07', 'mgr-01', '2026-11', 4, 4, 4, 'Updated all vendor onboarding SOPs and cut ticket resolution time by 20%.', '2026-11-29T11:00:00Z'),
  ('emp-07', 'mgr-01', '2026-12', 4, 5, 4, 'Zero SLA breaches across December peak volume.', '2026-12-16T09:00:00Z'),

  -- Meera Krishnan (emp-08)
  ('emp-08', 'mgr-01', '2026-11', 4, 5, 5, 'Crisp PRDs and proactive stakeholder alignment ahead of the mobile release.', '2026-11-29T14:50:00Z'),
  ('emp-08', 'mgr-01', '2026-12', 4, 5, 5, 'Ran structured UAT bug bashes and kept launch scope tightly controlled.', '2026-12-15T16:15:00Z'),

  -- Arjun Reddy (emp-09)
  ('emp-09', 'mgr-01', '2026-10', 4, 5, 4, 'Upgraded CI runners and reduced build times by 40%.', '2026-10-29T15:30:00Z'),
  ('emp-09', 'mgr-01', '2026-11', 5, 5, 4, 'Zero-downtime TLS & secrets rotation completed cleanly.', '2026-11-30T13:10:00Z'),

  -- Ishita Chatterjee (emp-10)
  ('emp-10', 'mgr-01', '2026-11', 4, 4, 5, 'Delivered cohesive social and deck templates that elevated external pitch quality.', '2026-11-28T15:00:00Z'),
  ('emp-10', 'mgr-01', '2026-12', 5, 4, 5, 'Produced the Q4 customer showcase assets ahead of deadline with minimal revisions.', '2026-12-14T17:20:00Z'),

  -- Siddharth Joshi (emp-11)
  ('emp-11', 'mgr-01', '2026-10', 3, 4, 4, 'Strong outbound pipeline generation; CRM notes need more consistent post-call updates.', '2026-10-30T18:00:00Z'),
  ('emp-11', 'mgr-01', '2026-11', 4, 4, 5, 'Closed 4 mid-market renewals and kept CRM deal stages spotless.', '2026-11-30T17:30:00Z'),

  -- Neha Kapoor (emp-12)
  ('emp-12', 'mgr-01', '2026-11', 5, 5, 5, 'Achieved 98% CSAT across enterprise accounts and mentored two junior reps.', '2026-11-29T18:00:00Z'),
  ('emp-12', 'mgr-01', '2026-12', 5, 5, 5, 'Turned around an at-risk account with a structured 30-day adoption plan.', '2026-12-16T10:30:00Z'),

  -- Karan Singhania (emp-13)
  ('emp-13', 'mgr-01', '2026-11', 3, 3, 4, 'Inventory reconciliation was accurate, though two late check-ins delayed morning dispatch briefings.', '2026-11-29T09:45:00Z'),

  -- Divya Menon (emp-14)
  ('emp-14', 'mgr-01', '2026-11', 4, 5, 4, 'Resolved iOS offline-sync crash affecting 4% of sessions.', '2026-11-30T11:20:00Z'),
  ('emp-14', 'mgr-01', '2026-12', 5, 5, 5, 'Shipped biometric unlock cleanly across both iOS and Android builds.', '2026-12-15T15:40:00Z'),

  -- Rahul Deshmukh (emp-15)
  ('emp-15', 'mgr-01', '2026-11', 4, 4, 4, 'Stabilized nightly ETL jobs and added clear Slack failure alerts.', '2026-11-29T13:40:00Z'),

  -- Tanvi Bansal (emp-16)
  ('emp-16', 'mgr-01', '2026-11', 4, 5, 5, 'Lifecycle email A/B tests lifted activation by 11%.', '2026-11-30T14:25:00Z'),

  -- Nikhil Agarwal (emp-17)
  ('emp-17', 'mgr-01', '2026-11', 4, 5, 4, 'Closed monthly books 2 days faster than Q3 average with zero audit flags.', '2026-11-29T16:10:00Z'),

  -- Pooja Bhatt (emp-18)
  ('emp-18', 'mgr-01', '2026-11', 4, 4, 5, 'Product walkthrough animations were crisp and well received by Sales.', '2026-11-30T12:15:00Z'),

  -- Aditya Saxena (emp-19)
  ('emp-19', 'mgr-01', '2026-11', 3, 4, 4, 'Booked 16 qualified discovery calls; focus next month on tighter qualification before handoff.', '2026-11-29T17:45:00Z'),

  -- Riya Ghosh (emp-20)
  ('emp-20', 'mgr-01', '2026-11', 5, 5, 5, 'Cut Kubernetes pod cold-start overhead by 28% and documented runbooks thoroughly.', '2026-11-30T18:10:00Z')
on conflict (employee_id, review_month) do nothing;
