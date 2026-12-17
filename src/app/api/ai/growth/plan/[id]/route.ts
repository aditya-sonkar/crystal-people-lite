import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { UpdatePlanRequestSchema } from "@/lib/growth-schemas";
import { getServerSupabase, verifyManagerRole } from "@/lib/supabase-server";
import {
  GrowthMilestoneRecord,
  GrowthPlanRecord,
  GrowthPlanWithProgress,
  Review,
} from "@/lib/types";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = getServerSupabase();

    const { data: planData, error: planErr } = await supabase
      .from("growth_plans")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (planErr) {
      throw new Error(planErr.message);
    }
    if (!planData) {
      return NextResponse.json({ error: "Growth plan not found." }, { status: 404 });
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
        .eq("employee_id", plan.employee_id)
        .order("review_month", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    const payload: GrowthPlanWithProgress = {
      plan,
      milestones: (milestoneData ?? []) as GrowthMilestoneRecord[],
      latestReview: (latestRevData ?? null) as Review | null,
    };

    return NextResponse.json(payload);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load growth plan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const rawBody = await req.json();
    const input = UpdatePlanRequestSchema.parse(rawBody);

    const supabase = getServerSupabase();
    await verifyManagerRole(supabase, input.managerId);

    const { data: planData, error: planErr } = await supabase
      .from("growth_plans")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (planErr || !planData) {
      return NextResponse.json({ error: "Growth plan not found." }, { status: 404 });
    }

    const plan = planData as GrowthPlanRecord;
    const now = new Date().toISOString();

    if (input.milestoneId) {
      const updateFields: Record<string, string> = { updated_at: now };
      if (input.milestoneStatus) updateFields.status = input.milestoneStatus;
      if (typeof input.managerNotes === "string") {
        updateFields.manager_notes = input.managerNotes;
      }

      const { error: msErr } = await supabase
        .from("growth_plan_milestones")
        .update(updateFields)
        .eq("id", input.milestoneId)
        .eq("plan_id", plan.id);

      if (msErr) {
        throw new Error(msErr.message || "Failed to update milestone.");
      }
    }

    if (input.planStatus) {
      const { error: pErr } = await supabase
        .from("growth_plans")
        .update({ status: input.planStatus, updated_at: now })
        .eq("id", plan.id);

      if (pErr) {
        throw new Error(pErr.message || "Failed to update plan status.");
      }
    } else {
      await supabase
        .from("growth_plans")
        .update({ updated_at: now })
        .eq("id", plan.id);
    }

    const [{ data: updatedPlan }, { data: milestoneData }, { data: latestRevData }] =
      await Promise.all([
        supabase.from("growth_plans").select("*").eq("id", plan.id).single(),
        supabase
          .from("growth_plan_milestones")
          .select("*")
          .eq("plan_id", plan.id)
          .order("week_number", { ascending: true }),
        supabase
          .from("reviews")
          .select("*")
          .eq("employee_id", plan.employee_id)
          .order("review_month", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

    const payload: GrowthPlanWithProgress = {
      plan: updatedPlan as GrowthPlanRecord,
      milestones: (milestoneData ?? []) as GrowthMilestoneRecord[],
      latestReview: (latestRevData ?? null) as Review | null,
    };

    return NextResponse.json(payload);
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid update payload.", details: err.issues.map((i) => i.message) },
        { status: 400 }
      );
    }
    const message =
      err instanceof Error ? err.message : "Failed to update growth plan.";
    const status = message.startsWith("Unauthorized")
      ? 401
      : message.startsWith("Forbidden")
      ? 403
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
