import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { callFreeAI, extractJsonObject } from "@/lib/ai";
import {
  CreatePlanRequestSchema,
  GrowthPlanPayloadSchema,
} from "@/lib/growth-schemas";
import {
  fetchTrustedEmployeeHistory,
  getServerSupabase,
  isMissingTableError,
  verifyManagerRole,
} from "@/lib/supabase-server";
import {
  GrowthMilestoneRecord,
  GrowthPlanRecord,
  GrowthPlanWithProgress,
} from "@/lib/types";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const employeeId = searchParams.get("employeeId")?.trim();
    if (!employeeId) {
      return NextResponse.json(
        { error: "employeeId query parameter is required." },
        { status: 400 }
      );
    }

    const supabase = getServerSupabase();
    const { data: planData, error: planErr } = await supabase
      .from("growth_plans")
      .select("*")
      .eq("employee_id", employeeId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (planErr) {
      if (isMissingTableError(planErr)) {
        return NextResponse.json({ plan: null, schemaMissing: true });
      }
      throw new Error(planErr.message || "Failed to fetch growth plan.");
    }

    if (!planData) {
      return NextResponse.json({ plan: null, milestones: [], latestReview: null });
    }

    const plan = planData as GrowthPlanRecord;

    const [{ data: milestoneData }, { data: latestRevData }] = await Promise.all([
      supabase
        .from("growth_plan_milestones")
        .select("*")
        .eq("plan_id", plan.id)
        .order("week_number", { ascending: true }),
      supabase
        .from("reviews")
        .select("*")
        .eq("employee_id", employeeId)
        .order("review_month", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    const payload: GrowthPlanWithProgress = {
      plan,
      milestones: (milestoneData ?? []) as GrowthMilestoneRecord[],
      latestReview: (latestRevData ?? null) as GrowthPlanWithProgress["latestReview"],
    };

    return NextResponse.json(payload);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch growth plan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.json();
    const input = CreatePlanRequestSchema.parse(rawBody);

    const supabase = getServerSupabase();
    await verifyManagerRole(supabase, input.managerId);
    const { employee, reviews } = await fetchTrustedEmployeeHistory(
      supabase,
      input.employeeId
    );

    const latestReview =
      reviews.length > 0 ? reviews[reviews.length - 1] : null;
    const baselineAvg =
      reviews.length > 0
        ? Number(
            (
              reviews.reduce((s, r) => s + Number(r.overall_score), 0) /
              reviews.length
            ).toFixed(2)
          )
        : null;

    const systemPrompt = `You are a Principal Engineering & People Operations Coach at Crystal Group.
A manager has approved Scenario ${input.selectedScenarioKey} ("${input.scenario.scenarioName}") to help ${employee.name} (${employee.title}, ${employee.department}) improve on "${input.improvementArea}".

Generate a practical, concrete 30-day development plan with EXACTLY 4 weekly milestones (Week 1 through Week 4).
Ground every checkpoint in the approved strategy's actions and measurable success metrics. Do NOT invent past accomplishments or predict fake future review scores.

Respond ONLY with valid JSON matching this exact schema:
{
  "planTitle": "Short clear 30-day plan title",
  "thirtyDayObjective": "1-2 sentences describing the concrete 30-day goal",
  "managerSupportRequired": ["Specific manager support 1", "Specific manager support 2"],
  "nextReviewCheckpoints": ["Mid-month 1:1 check question or checkpoint", "End-of-month review verification item"],
  "milestones": [
    { "weekNumber": 1, "title": "Week 1 milestone title", "successCriteria": "Clear observable criteria", "targetDate": "Day 7" },
    { "weekNumber": 2, "title": "Week 2 milestone title", "successCriteria": "Clear observable criteria", "targetDate": "Day 14" },
    { "weekNumber": 3, "title": "Week 3 milestone title", "successCriteria": "Clear observable criteria", "targetDate": "Day 21" },
    { "weekNumber": 4, "title": "Week 4 milestone title", "successCriteria": "Clear observable criteria", "targetDate": "Day 30" }
  ]
}`;

    const userPrompt = `Approved Strategy: ${input.scenario.scenarioName}
Objective: ${input.scenario.objective}
Key Actions: ${input.scenario.actions.join(" | ")}
Success Metrics: ${input.scenario.successMetrics
      .map((m) => `${m.metric} (${m.target})`)
      .join(" | ")}
Risks to mitigate: ${input.scenario.risks.join(" | ")}
Analysis focus: ${input.analysis.suggestedFocus}`;

    const aiRes = await callFreeAI(systemPrompt, userPrompt);
    const parsedRaw = extractJsonObject<unknown>(aiRes.text);
    const planJson = GrowthPlanPayloadSchema.parse(parsedRaw);

    // Archive any previously active plans for this employee so only one active plan tracks cleanly
    await supabase
      .from("growth_plans")
      .update({ status: "archived", updated_at: new Date().toISOString() })
      .eq("employee_id", employee.id)
      .eq("status", "active");

    const { data: insertedPlan, error: planErr } = await supabase
      .from("growth_plans")
      .insert({
        run_id: input.runId ?? null,
        employee_id: employee.id,
        manager_id: input.managerId,
        selected_scenario: `${input.selectedScenarioKey}: ${input.scenario.scenarioName}`,
        improvement_area: input.improvementArea,
        plan_json: planJson,
        baseline_avg: baselineAvg,
        baseline_review_month: latestReview?.review_month ?? null,
        status: "active",
      })
      .select("*")
      .single();

    if (planErr || !insertedPlan) {
      if (isMissingTableError(planErr)) {
        return NextResponse.json(
          {
            error:
              "Growth Simulator database tables are missing. Please run the updated supabase/schema.sql in your SQL Editor first.",
            schemaMissing: true,
          },
          { status: 500 }
        );
      }
      throw new Error(planErr?.message || "Failed to save approved growth plan.");
    }

    const plan = insertedPlan as GrowthPlanRecord;

    const milestoneRows = planJson.milestones.map((m) => ({
      plan_id: plan.id,
      week_number: m.weekNumber,
      title: m.title,
      success_criteria: m.successCriteria,
      target_date: m.targetDate,
      status: "pending",
      manager_notes: "",
    }));

    const { data: insertedMilestones, error: msErr } = await supabase
      .from("growth_plan_milestones")
      .insert(milestoneRows)
      .select("*")
      .order("week_number", { ascending: true });

    if (msErr) {
      throw new Error(msErr.message || "Failed to save plan milestones.");
    }

    const response: GrowthPlanWithProgress = {
      plan,
      milestones: (insertedMilestones ?? []) as GrowthMilestoneRecord[],
      latestReview,
    };

    return NextResponse.json(response);
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          error: "Invalid request or AI plan structure.",
          details: err.issues.map((i) => i.message),
        },
        { status: 400 }
      );
    }
    const message =
      err instanceof Error ? err.message : "Failed to generate growth plan.";
    const status = message.startsWith("Unauthorized")
      ? 401
      : message.startsWith("Forbidden")
      ? 403
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
