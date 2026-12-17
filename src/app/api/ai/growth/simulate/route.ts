import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { callFreeAI, extractJsonObject } from "@/lib/ai";
import {
  GrowthSimulationPayloadSchema,
  SimulateRequestSchema,
} from "@/lib/growth-schemas";
import {
  fetchTrustedEmployeeHistory,
  getServerSupabase,
  isMissingTableError,
  verifyManagerRole,
} from "@/lib/supabase-server";
import { GrowthSimulationResult } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const rawBody = await req.json();
    const { employeeId, managerId } = SimulateRequestSchema.parse(rawBody);

    const supabase = getServerSupabase();
    await verifyManagerRole(supabase, managerId);
    const { employee, reviews, existingPlans } =
      await fetchTrustedEmployeeHistory(supabase, employeeId);

    if (employee.role !== "employee") {
      return NextResponse.json(
        { error: "Growth simulations apply to team member accounts." },
        { status: 400 }
      );
    }

    const reviewCount = reviews.length;
    const avgScore =
      reviewCount > 0
        ? Number(
            (
              reviews.reduce((sum, r) => sum + Number(r.overall_score), 0) /
              reviewCount
            ).toFixed(2)
          )
        : null;

    const scoreTrend =
      reviewCount >= 2
        ? Number(
            (
              Number(reviews[reviewCount - 1].overall_score) -
              Number(reviews[reviewCount - 2].overall_score)
            ).toFixed(2)
          )
        : null;

    const historyBlock =
      reviewCount > 0
        ? reviews
            .map(
              (r) =>
                `- Review ${r.review_month} (id: ${r.id}): Output Quality=${r.output_quality}/5, Attendance=${r.attendance}/5, Teamwork=${r.teamwork}/5, Overall=${r.overall_score}/5 | Manager Comment: "${r.comment}"`
            )
            .join("\n")
        : "No historical monthly reviews are recorded in the database for this employee yet.";

    const existingPlanBlock =
      existingPlans.length > 0
        ? existingPlans
            .map(
              (p) =>
                `- Plan (${p.status}) for "${p.improvement_area}" using strategy "${p.selected_scenario}"`
            )
            .join("\n")
        : "None.";

    const systemPrompt = `You are a Principal People Science & Engineering Growth Advisor at Crystal Group.
Analyze ONLY the verified monthly review records provided from the database and build an evidence-backed Growth Scenario Simulation.

STRICT GROUNDING RULES:
1. NEVER invent projects, behaviors, incidents, metrics, or months not present in the provided records.
2. Only cite observations in "supportingEvidence" and "evidence" using exact reviewMonth values from the database (e.g., "2026-11" or "November 2026") and facts grounded in the manager comments or 1-5 scores.
3. If fewer than 2 reviews exist, or if comments lack detail for a dimension, set "evidenceSufficiency" to "limited" (or "moderate") and state clearly what is missing in "missingInformation".
4. Do NOT predict fake future numeric scores (never claim "score will rise to 4.7"). Focus on observable behaviors, trade-offs, risks, effort, and measurable process metrics.
5. Scenario A and Scenario B must be TWO GENUINELY DIFFERENT strategies addressing the identified improvement area (e.g., structured async checkpoints vs. peer pairing/mentoring, or tooling/SOP cadence vs. shadow/feedback loops).

Respond ONLY with valid JSON matching this exact schema:
{
  "analysis": {
    "evidenceSufficiency": "strong" | "moderate" | "limited",
    "topStrength": "1-2 sentences summarizing verified top strength",
    "improvementArea": "Short 2-4 word theme (e.g., Attendance Consistency, Handoff Clarity, Code Quality Rigor)",
    "improvementSummary": "1-2 sentences strictly grounded in the database history",
    "supportingEvidence": [
      { "reviewMonth": "YYYY-MM", "observation": "Exact grounded observation from that review" }
    ],
    "missingInformation": ["Gap or missing context if applicable"],
    "suggestedFocus": "1 concise sentence on what development focus unlocks the next level"
  },
  "scenarios": [
    {
      "scenarioKey": "A",
      "scenarioName": "Concise Strategy A Name",
      "objective": "Clear 1-sentence objective",
      "effortLevel": "low" | "medium" | "high",
      "evidence": [{ "reviewMonth": "YYYY-MM", "observation": "Grounded link to history" }],
      "actions": ["Action 1", "Action 2", "Action 3"],
      "expectedBenefits": ["Benefit 1", "Benefit 2"],
      "risks": ["Risk 1", "Risk 2"],
      "successMetrics": [{ "metric": "Measurable indicator", "target": "Concrete 30-day target" }],
      "assumptions": ["Unverified assumption behind Strategy A"]
    },
    {
      "scenarioKey": "B",
      "scenarioName": "Concise Strategy B Name",
      "objective": "Clear 1-sentence objective",
      "effortLevel": "low" | "medium" | "high",
      "evidence": [{ "reviewMonth": "YYYY-MM", "observation": "Grounded link to history" }],
      "actions": ["Action 1", "Action 2", "Action 3"],
      "expectedBenefits": ["Benefit 1", "Benefit 2"],
      "risks": ["Risk 1", "Risk 2"],
      "successMetrics": [{ "metric": "Measurable indicator", "target": "Concrete 30-day target" }],
      "assumptions": ["Unverified assumption behind Strategy B"]
    }
  ],
  "comparison": {
    "problemAddressedByA": "1-2 sentences explaining which root cause Strategy A targets",
    "problemAddressedByB": "1-2 sentences explaining which root cause Strategy B targets",
    "keyTradeOffs": ["Trade-off 1 between A and B", "Trade-off 2 between A and B"],
    "measurementApproach": "1-2 sentences on how the manager will evaluate progress at next month's check-in",
    "unverifiedAssumptions": ["Assumption 1 to check with the employee before committing", "Assumption 2"]
  }
}`;

    const userPrompt = `Employee Profile:
- Name: ${employee.name}
- Title: ${employee.title}
- Department: ${employee.department}
- Total Reviews on Record: ${reviewCount}
- Computed Average Score: ${avgScore ?? "N/A"}
- Latest Month Delta: ${scoreTrend !== null ? (scoreTrend >= 0 ? `+${scoreTrend}` : `${scoreTrend}`) : "N/A"}

Verified Monthly Reviews (oldest to newest):
${historyBlock}

Existing Development Plans:
${existingPlanBlock}`;

    const aiRes = await callFreeAI(systemPrompt, userPrompt);
    const parsedRaw = extractJsonObject<unknown>(aiRes.text);
    const validated = GrowthSimulationPayloadSchema.parse(parsedRaw);

    const sourceReviewIds = reviews.map((r) => r.id);

    let runId: string | null = null;
    let persisted = false;
    let schemaMissing = false;

    const { data: runRow, error: insertErr } = await supabase
      .from("growth_scenario_runs")
      .insert({
        employee_id: employee.id,
        manager_id: managerId,
        analysis_json: validated.analysis,
        scenarios_json: validated.scenarios,
        comparison_json: validated.comparison,
        source_review_ids: sourceReviewIds,
        provider: aiRes.provider,
      })
      .select("id")
      .single();

    if (insertErr) {
      if (isMissingTableError(insertErr)) {
        schemaMissing = true;
      } else {
        throw new Error(insertErr.message || "Failed to save scenario run.");
      }
    } else if (runRow) {
      runId = (runRow as { id: string }).id;
      persisted = true;
    }

    const response: GrowthSimulationResult = {
      runId,
      persisted,
      schemaMissing,
      employee,
      reviewCount,
      avgScore,
      scoreTrend,
      sourceReviewIds,
      analysis: validated.analysis,
      scenarios: validated.scenarios,
      comparison: validated.comparison,
      provider: aiRes.provider,
    };

    return NextResponse.json(response);
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          error: "Invalid request or AI response schema mismatch.",
          details: err.issues.map((i) => i.message),
        },
        { status: 400 }
      );
    }
    const message =
      err instanceof Error ? err.message : "Failed to run Growth Simulation.";
    const status = message.startsWith("Unauthorized")
      ? 401
      : message.startsWith("Forbidden")
      ? 403
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
