# Crystal People (Lite) — One-Page Technical Document

## 1. Architecture Overview

Crystal People (Lite) is an internal monthly performance check-in and growth planning application for a 20-member team with two roles (**Manager** and **Employee**).

```text
Browser (Next.js App Router Client)
 ├── /           -> 1-click team login & role switcher
 ├── /manager    -> Overview insights, 1-5 scoring + AI Feedback Coach, AI Growth Scenario Simulator
 └── /employee   -> KPI summary, monthly dimension bars, timeline, AI Growth Digest
        │
        ├──► Supabase PostgreSQL (@supabase/supabase-js)
        │      ├── employees (1 manager + 20 team members)
        │      ├── reviews (1 row per employee per month, unique constraint)
        │      ├── growth_scenario_runs (analysis, A/B scenarios, trade-offs, source_review_ids[])
        │      ├── growth_plans (approved 30-day roadmap + baseline metrics)
        │      └── growth_plan_milestones (weekly 1-4 status + manager observations)
        │
        └──► Next.js API Route Handlers (Zod-validated)
               ├── /api/ai/coach            (Score-comment alignment + SBI rewrite)
               ├── /api/ai/digest           (Longitudinal employee growth digest)
               ├── /api/ai/growth/simulate  (Trusted DB history -> insights + A/B strategies)
               └── /api/ai/growth/plan[/id] (30-day plan creation + milestone progress updates)
                      └── Google Gemini 3.5 Flash-Lite (with 3.1 Flash-Lite / Groq support)
```

### Key Technical Decisions
- **Server-Side AI & Zero Client Trust:** AI endpoints run strictly in Next.js Route Handlers so API keys remain private. Specifically, `/api/ai/growth/simulate` verifies `managerId` (`role === 'manager'`) and fetches `reviews` directly from PostgreSQL—never trusting client-submitted scores—and validates all LLM JSON responses with **Zod** (`src/lib/growth-schemas.ts`).
- **Evidence Grounding & Auditability:** Prompts explicitly forbid inventing metrics or fake future score predictions. Every simulation stores `source_review_ids uuid[]` in `growth_scenario_runs`, and explicitly surfaces `evidenceSufficiency` and `missingInformation` when review history is sparse.
- **Relational Schema (`supabase/schema.sql`):** `reviews` enforces `CHECK (1..5)` constraints, a `GENERATED ALWAYS` `overall_score` column, and `UNIQUE(employee_id, review_month)` for idempotent monthly `upsert`.
- **Prototype Auth Trade-off:** Per assignment scope, sign-in uses a 1-click roster stored in `localStorage` with permissive prototype RLS policies; in production, this swaps cleanly to Supabase Auth (`auth.uid()`) with manager/employee RLS checks.

---

## 2. Short Note: AI Design Rationale & Future Improvements

### Why did I use AI the way I did?
Generic AI chat sidebars feel like decoration in a performance tool. Instead, I built AI around the real lifecycle of a monthly check-in:

1. **Flagship — AI Growth Scenario Simulator (`/api/ai/growth/*`):** Rating past performance is easy; deciding *how* to help someone improve next month is hard. Given an employee's verified check-in history, the simulator identifies an evidence-backed focus area, generates **two genuinely distinct strategies** (actions, risks, effort, measurable 30-day indicators, and unverified assumptions), lets the manager compare trade-offs side-by-side, and converts explicit manager approval into a **4-week milestone roadmap** tracked against next month's actual review.
2. **Input Quality Guardrail — AI Feedback Coach (`/api/ai/coach`):** Catches score-to-comment mismatches before submission (e.g., a low score paired with a vague comment) and proposes an editable Situation–Behavior–Impact (SBI) rewrite.
3. **Employee Synthesis — AI Growth Digest (`/api/ai/digest`):** Distills multi-month check-ins into clear recurring strengths, watch-out areas, and next-month goals.

### What would I improve with more time?
- **Role-Based Auth & Strict RLS:** Swap 1-click login for Google Workspace SSO / Supabase Auth with row-level security restricting employees to their own rows and managers to their direct reports.
- **Automated Monthly Cadence:** Scheduled reminders (Slack/email) when monthly check-ins or active 30-day milestone checkpoints are due.
- **Employee Co-Authoring on Milestones:** Allow employees to post weekly milestone reflections ahead of 1:1 syncs while keeping manager sign-off authoritative.
