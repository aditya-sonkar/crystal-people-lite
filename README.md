# Crystal People (Lite)

Monthly performance check-in tool for a 20-person team at **Crystal Group**, built with **Next.js (App Router)**, **Tailwind CSS**, **Supabase**, and **Groq / Google Gemini** free AI APIs.

## Features

- **1-Click Team Login (`/`):** Sign in immediately as the Manager or any of the 20 team members (no password setup friction).
- **Manager Dashboard (`/manager`):**
  - **Overview:** Team check-in progress, dimension averages, and department score breakdown.
  - **Performance Review:** Score employees `1–5` across **Output Quality**, **Attendance**, and **Teamwork**, inspect last month's context, and submit/update reviews in PostgreSQL.
  - **AI Feedback Coach (`/api/ai/coach`):** Checks score-vs-comment alignment, flags gaps, and suggests constructive SBI-framework rewrites + next-month focus.
  - **AI Growth Scenario Simulator (`/api/ai/growth/simulate`, `/api/ai/growth/plan`):** Fetches trusted database history, cites exact review months, generates two contrasting strategies (Scenario A vs B) with trade-offs & unverified assumptions, and converts manager approval into a trackable 30-day milestone roadmap (`growth_scenario_runs`, `growth_plans`, `growth_plan_milestones`).
- **Employee Dashboard (`/employee`):**
  - Score summary, dimension averages, monthly trend bars, and chronological timeline with live timestamps.
  - **AI Growth Digest (`/api/ai/digest`):** Synthesizes multi-month history into consistent strengths, watch-out areas, and next-month goals.

---

## Local Setup (5 Minutes)

### 1. Install Dependencies
```bash
npm install
```

### 2. Create Supabase Project & Seed Data
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query**, paste the full contents of [`supabase/schema.sql`](./supabase/schema.sql), and click **Run**.
   - This creates `employees` (1 Manager + 20 Employees), `reviews` (Sep–Dec 2026 seed data), and Growth Simulator tables (`growth_scenario_runs`, `growth_plans`, `growth_plan_milestones`).

### 3. Get a Free AI API Key (Pick Either One)
- **Option A — Groq (Recommended, fast):** Get a free key at [console.groq.com/keys](https://console.groq.com/keys).
- **Option B — Google Gemini:** Get a free key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey).

### 4. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your keys:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
GROQ_API_KEY=your-groq-key
# or GEMINI_API_KEY=your-gemini-key
```

### 5. Run Locally
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Deploying to Vercel
1. Push this folder to a GitHub repository.
2. Import the repo in [vercel.com](https://vercel.com).
3. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `GROQ_API_KEY` (or `GEMINI_API_KEY`) in **Project Settings → Environment Variables**.
4. Deploy!
