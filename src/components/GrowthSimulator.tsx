"use client";

import { useEffect, useMemo, useState } from "react";
import {
  IconAlertCircle,
  IconArrowRight,
  IconCheckCircle,
  IconSparkle,
  IconSpinner,
  IconTarget,
  IconWarning,
} from "@/components/Icons";
import { formatMonthLabel, getInitials } from "@/lib/auth";
import {
  Employee,
  GrowthPlanWithProgress,
  GrowthSimulationResult,
  MilestoneStatus,
  Review,
} from "@/lib/types";

interface GrowthSimulatorProps {
  employee: Employee;
  managerId: string;
  reviews: Review[];
  onOpenReviewForm?: () => void;
}

type SimStep = "insight" | "compare" | "plan";

const SUFFICIENCY_LABEL: Record<string, string> = {
  strong: "Strong evidence",
  moderate: "Moderate evidence",
  limited: "Limited history",
};

export function GrowthSimulator({
  employee,
  managerId,
  reviews,
  onOpenReviewForm,
}: GrowthSimulatorProps) {
  const [step, setStep] = useState<SimStep>("insight");
  const [simulation, setSimulation] = useState<GrowthSimulationResult | null>(null);
  const [simLoading, setSimLoading] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);

  const [selectedKey, setSelectedKey] = useState<"A" | "B">("A");
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  const [savedPlan, setSavedPlan] = useState<GrowthPlanWithProgress | null>(null);
  const [loadingSavedPlan, setLoadingSavedPlan] = useState(true);
  const [schemaMissing, setSchemaMissing] = useState(false);

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [updatingMilestoneId, setUpdatingMilestoneId] = useState<string | null>(null);

  const empReviews = useMemo(
    () =>
      reviews
        .filter((r) => r.employee_id === employee.id)
        .sort((a, b) => a.review_month.localeCompare(b.review_month)),
    [reviews, employee.id]
  );

  const stats = useMemo(() => {
    const count = empReviews.length;
    if (count === 0) {
      return { avg: null as number | null, delta: null as number | null, count: 0 };
    }
    const avg = Number(
      (
        empReviews.reduce((s, r) => s + Number(r.overall_score), 0) / count
      ).toFixed(2)
    );
    const delta =
      count >= 2
        ? Number(
            (
              Number(empReviews[count - 1].overall_score) -
              Number(empReviews[count - 2].overall_score)
            ).toFixed(2)
          )
        : null;
    return { avg, delta, count };
  }, [empReviews]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    fetch(`/api/ai/growth/plan?employeeId=${encodeURIComponent(employee.id)}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setSimulation(null);
        setSimError(null);
        setPlanError(null);
        setSelectedKey("A");
        setEditingNoteId(null);
        setSchemaMissing(Boolean(data.schemaMissing));

        if (data.plan) {
          const typed = data as GrowthPlanWithProgress;
          setSavedPlan(typed);
          setStep("plan");
          const initialNotes: Record<string, string> = {};
          for (const m of typed.milestones) {
            initialNotes[m.id] = m.manager_notes ?? "";
          }
          setNoteDrafts(initialNotes);
        } else {
          setSavedPlan(null);
          setStep("insight");
          setNoteDrafts({});
        }
      })
      .catch(() => {
        if (active) setSavedPlan(null);
      })
      .finally(() => {
        if (active) setLoadingSavedPlan(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [employee.id]);

  const handleRunSimulation = async () => {
    setSimLoading(true);
    setSimError(null);
    setPlanError(null);
    try {
      const res = await fetch("/api/ai/growth/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: employee.id,
          managerId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to simulate growth scenarios.");
      }
      const typed = data as GrowthSimulationResult;
      setSimulation(typed);
      setSelectedKey("A");
      setStep("insight");
      if (typed.schemaMissing) setSchemaMissing(true);
    } catch (err) {
      setSimError(
        err instanceof Error ? err.message : "Could not run growth simulation."
      );
    } finally {
      setSimLoading(false);
    }
  };

  const handleApproveAndCreatePlan = async () => {
    if (!simulation) return;
    const chosen =
      simulation.scenarios.find((s) => s.scenarioKey === selectedKey) ??
      simulation.scenarios[0];

    setPlanLoading(true);
    setPlanError(null);
    try {
      const res = await fetch("/api/ai/growth/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          runId: simulation.runId,
          employeeId: employee.id,
          managerId,
          selectedScenarioKey: chosen.scenarioKey,
          improvementArea: simulation.analysis.improvementArea,
          scenario: chosen,
          analysis: simulation.analysis,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.schemaMissing) setSchemaMissing(true);
        throw new Error(data.error || "Failed to generate 30-day growth plan.");
      }
      const typed = data as GrowthPlanWithProgress;
      setSavedPlan(typed);
      setStep("plan");
      const nextNotes: Record<string, string> = {};
      for (const m of typed.milestones) {
        nextNotes[m.id] = m.manager_notes ?? "";
      }
      setNoteDrafts(nextNotes);
    } catch (err) {
      setPlanError(
        err instanceof Error ? err.message : "Could not save growth plan."
      );
    } finally {
      setPlanLoading(false);
    }
  };

  const handleUpdateMilestone = async (
    milestoneId: string,
    nextStatus?: MilestoneStatus,
    notesOverride?: string
  ) => {
    if (!savedPlan) return;
    setUpdatingMilestoneId(milestoneId);
    try {
      const res = await fetch(`/api/ai/growth/plan/${savedPlan.plan.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          managerId,
          milestoneId,
          milestoneStatus: nextStatus,
          managerNotes:
            typeof notesOverride === "string"
              ? notesOverride
              : noteDrafts[milestoneId] ?? "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update milestone.");
      }
      setSavedPlan(data as GrowthPlanWithProgress);
      setEditingNoteId(null);
    } catch (err) {
      setPlanError(
        err instanceof Error ? err.message : "Failed to update milestone."
      );
    } finally {
      setUpdatingMilestoneId(null);
    }
  };

  const completedCount = savedPlan
    ? savedPlan.milestones.filter((m) => m.status === "completed").length
    : 0;
  const totalMilestones = savedPlan ? savedPlan.milestones.length : 0;

  return (
    <div className="space-y-5">
      {schemaMissing && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900">
          <IconWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            Run Section 5 of <code className="rounded bg-white px-1 py-0.5 font-mono">supabase/schema.sql</code> in your Supabase SQL Editor to persist growth plans and milestones.
          </div>
        </div>
      )}

      {/* Compact Header Bar */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#171a1b] text-xs font-semibold text-white">
              {getInitials(employee.name)}
            </div>
            <div>
              <h1 className="font-heading text-xl font-medium text-[#171a1b]">
                {employee.name}
              </h1>
              <p className="text-xs text-[#524F4C]">
                {employee.title} · {employee.department} · Avg{" "}
                <span className="font-semibold text-[#171a1b]">
                  {stats.avg !== null ? stats.avg.toFixed(2) : "—"}
                </span>
                {stats.delta !== null && (
                  <span>
                    {" "}
                    ({stats.delta > 0 ? `+${stats.delta}` : stats.delta} trend)
                  </span>
                )}{" "}
                · {stats.count} review{stats.count === 1 ? "" : "s"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenReviewForm && (
              <button
                type="button"
                onClick={onOpenReviewForm}
                className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-[#171a1b] hover:bg-neutral-50 transition cursor-pointer"
              >
                Review Form
              </button>
            )}
            <button
              type="button"
              onClick={handleRunSimulation}
              disabled={simLoading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#171a1b] px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-60 transition cursor-pointer"
            >
              {simLoading ? (
                <IconSpinner className="h-3.5 w-3.5" />
              ) : (
                <IconSparkle className="h-3.5 w-3.5" />
              )}
              <span>
                {simLoading
                  ? "Simulating..."
                  : simulation
                  ? "New Simulation"
                  : "Simulate Growth"}
              </span>
            </button>
          </div>
        </div>

        {/* Clean 3-Step Switcher */}
        {(simulation || savedPlan) && (
          <div className="flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-3 text-xs">
            <button
              type="button"
              disabled={!simulation}
              onClick={() => setStep("insight")}
              className={`rounded-lg px-3 py-1.5 font-medium transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                step === "insight"
                  ? "bg-[#EAF1FA] text-[#264E82]"
                  : "text-[#524F4C] hover:bg-neutral-50"
              }`}
            >
              1. Insight &amp; Evidence
            </button>
            <button
              type="button"
              disabled={!simulation}
              onClick={() => setStep("compare")}
              className={`rounded-lg px-3 py-1.5 font-medium transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                step === "compare"
                  ? "bg-[#EAF1FA] text-[#264E82]"
                  : "text-[#524F4C] hover:bg-neutral-50"
              }`}
            >
              2. Strategies A vs B
            </button>
            <button
              type="button"
              disabled={!savedPlan}
              onClick={() => setStep("plan")}
              className={`rounded-lg px-3 py-1.5 font-medium transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                step === "plan"
                  ? "bg-[#EAF1FA] text-[#264E82]"
                  : "text-[#524F4C] hover:bg-neutral-50"
              }`}
            >
              3. 30-Day Plan{savedPlan ? ` (${completedCount}/${totalMilestones})` : ""}
            </button>
          </div>
        )}
      </section>

      {simError && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
          <IconAlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{simError}</span>
        </div>
      )}

      {/* STEP 1: Insight & Evidence */}
      {simulation && step === "insight" && (
        <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading text-lg font-medium text-[#171a1b]">
              Verified insight
            </h2>
            <span className="text-xs font-medium text-[#524F4C]">
              {SUFFICIENCY_LABEL[simulation.analysis.evidenceSufficiency]} ·{" "}
              {simulation.sourceReviewIds.length} review
              {simulation.sourceReviewIds.length === 1 ? "" : "s"}
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-neutral-200 bg-neutral-50/60 p-4 space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                Top Strength
              </div>
              <p className="text-sm leading-relaxed text-[#171a1b]">
                {simulation.analysis.topStrength}
              </p>
            </div>

            <div className="rounded-xl border border-neutral-200 bg-neutral-50/60 p-4 space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#264E82]">
                Focus Area · {simulation.analysis.improvementArea}
              </div>
              <p className="text-sm leading-relaxed text-[#171a1b]">
                {simulation.analysis.improvementSummary}
              </p>
            </div>
          </div>

          {simulation.analysis.supportingEvidence.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#171a1b]">
                Supporting Evidence
              </div>
              <div className="space-y-1.5">
                {simulation.analysis.supportingEvidence.map((ev, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2.5 text-xs text-[#524F4C]"
                  >
                    <span className="shrink-0 rounded bg-[#EAF1FA] px-1.5 py-0.5 text-[10px] font-semibold text-[#264E82]">
                      {ev.reviewMonth}
                    </span>
                    <span>{ev.observation}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {simulation.analysis.missingInformation.length > 0 && (
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 text-xs text-[#524F4C]">
              <strong className="text-[#171a1b]">Note on missing context:</strong>{" "}
              {simulation.analysis.missingInformation.join(" ")}
            </div>
          )}

          <div className="flex items-center justify-end border-t border-neutral-100 pt-4">
            <button
              type="button"
              onClick={() => setStep("compare")}
              className="inline-flex items-center gap-2 rounded-lg bg-[#355C8C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#264E82] transition cursor-pointer"
            >
              <span>Compare Two Strategies</span>
              <IconArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 2: Side-by-Side Scenario Comparison */}
      {simulation && step === "compare" && (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            {simulation.scenarios.map((sc) => {
              const isSelected = selectedKey === sc.scenarioKey;
              return (
                <div
                  key={sc.scenarioKey}
                  onClick={() => setSelectedKey(sc.scenarioKey)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      setSelectedKey(sc.scenarioKey);
                    }
                  }}
                  className={`rounded-2xl border bg-white p-5 space-y-4 transition cursor-pointer ${
                    isSelected
                      ? "border-[#355C8C] ring-2 ring-[#355C8C]/20"
                      : "border-neutral-200 hover:border-neutral-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#264E82]">
                        Scenario {sc.scenarioKey}
                      </span>
                      <h2 className="font-heading text-lg font-medium text-[#171a1b]">
                        {sc.scenarioName}
                      </h2>
                    </div>
                    <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-[#524F4C] capitalize">
                      {sc.effortLevel} effort
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-[#524F4C]">
                    {sc.objective}
                  </p>

                  <ul className="list-disc pl-4 space-y-1 text-xs text-[#171a1b]">
                    {sc.actions.slice(0, 3).map((act, i) => (
                      <li key={i}>{act}</li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {sc.successMetrics.slice(0, 2).map((m, i) => (
                      <span
                        key={i}
                        className="rounded-md border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-[11px] text-[#524F4C]"
                      >
                        {m.metric}: <strong className="text-[#171a1b]">{m.target}</strong>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Expandable Trade-offs & Assumptions */}
          <details className="rounded-2xl border border-neutral-200 bg-white px-5 py-3.5 text-xs">
            <summary className="cursor-pointer font-semibold text-[#171a1b] select-none">
              View trade-offs, risks &amp; unverified assumptions
            </summary>
            <div className="mt-3 grid gap-4 border-t border-neutral-100 pt-3 md:grid-cols-2">
              <div className="space-y-1.5">
                <div className="font-semibold text-[#171a1b]">Key Trade-offs</div>
                <ul className="list-disc pl-4 space-y-1 text-[#524F4C]">
                  {simulation.comparison.keyTradeOffs.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-1.5">
                <div className="font-semibold text-[#171a1b]">
                  Unverified Assumptions
                </div>
                <ul className="list-disc pl-4 space-y-1 text-[#524F4C]">
                  {simulation.comparison.unverifiedAssumptions.map((u, i) => (
                    <li key={i}>{u}</li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="mt-3 text-[#524F4C]">
              <strong className="text-[#171a1b]">Measurement:</strong>{" "}
              {simulation.comparison.measurementApproach}
            </p>
          </details>

          {planError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <IconAlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{planError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white px-5 py-3.5">
            <span className="text-xs text-[#524F4C]">
              Selected:{" "}
              <strong className="text-[#171a1b]">
                Scenario {selectedKey}
              </strong>
            </span>
            <button
              type="button"
              onClick={handleApproveAndCreatePlan}
              disabled={planLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-[#355C8C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#264E82] disabled:opacity-60 transition cursor-pointer"
            >
              {planLoading ? (
                <IconSpinner className="h-3.5 w-3.5" />
              ) : (
                <IconTarget className="h-3.5 w-3.5" />
              )}
              <span>
                {planLoading
                  ? "Generating 30-Day Plan..."
                  : `Approve Scenario ${selectedKey} & Save Plan`}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Approved 30-Day Plan & Milestone Progress */}
      {loadingSavedPlan ? (
        <div className="flex items-center justify-center rounded-2xl border border-neutral-200 bg-white py-10 text-xs text-[#524F4C]">
          <IconSpinner className="mr-2 h-4 w-4" />
          Loading plan...
        </div>
      ) : savedPlan && step === "plan" ? (
        <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-100 pb-4">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#264E82]">
                {savedPlan.plan.selected_scenario}
              </span>
              <h2 className="mt-0.5 font-heading text-lg font-medium text-[#171a1b]">
                {savedPlan.plan.plan_json.planTitle}
              </h2>
              <p className="mt-1 text-xs text-[#524F4C]">
                {savedPlan.plan.plan_json.thirtyDayObjective}
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs">
              <div>
                <div className="text-[#524F4C]">Baseline</div>
                <div className="font-semibold text-[#171a1b] tabular-nums">
                  {savedPlan.plan.baseline_avg !== null
                    ? Number(savedPlan.plan.baseline_avg).toFixed(2)
                    : "—"}
                </div>
              </div>
              <div>
                <div className="text-[#524F4C]">
                  Latest ({savedPlan.latestReview ? formatMonthLabel(savedPlan.latestReview.review_month) : "None"})
                </div>
                <div className="font-semibold text-[#171a1b] tabular-nums">
                  {savedPlan.latestReview
                    ? Number(savedPlan.latestReview.overall_score).toFixed(2)
                    : "—"}
                </div>
              </div>
              <div>
                <div className="text-[#524F4C]">Done</div>
                <div className="font-semibold text-[#264E82] tabular-nums">
                  {completedCount}/{totalMilestones}
                </div>
              </div>
            </div>
          </div>

          <div className="divide-y divide-neutral-100">
            {savedPlan.milestones.map((ms) => {
              const isUpdating = updatingMilestoneId === ms.id;
              const isCompleted = ms.status === "completed";
              const isEditing = editingNoteId === ms.id;

              return (
                <div key={ms.id} className="py-3.5 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#264E82]">
                          Week {ms.week_number}
                        </span>
                        <span
                          className={`text-sm font-medium ${
                            isCompleted
                              ? "line-through text-[#524F4C]"
                              : "text-[#171a1b]"
                          }`}
                        >
                          {ms.title}
                        </span>
                      </div>
                      <p className="text-xs text-[#524F4C]">
                        {ms.success_criteria}
                      </p>
                      {ms.manager_notes && !isEditing && (
                        <p className="text-[11px] text-[#524F4C] italic">
                          Note: {ms.manager_notes}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingNoteId(isEditing ? null : ms.id)
                        }
                        className="rounded-lg border border-neutral-200 px-2.5 py-1 text-[11px] font-medium text-[#524F4C] hover:text-[#171a1b] cursor-pointer"
                      >
                        {ms.manager_notes ? "Edit note" : "Add note"}
                      </button>
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() =>
                          handleUpdateMilestone(
                            ms.id,
                            isCompleted ? "pending" : "completed"
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                          isCompleted
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "border border-neutral-200 bg-white text-[#171a1b] hover:bg-neutral-50"
                        }`}
                      >
                        <IconCheckCircle className="h-3 w-3" />
                        <span>{isCompleted ? "Completed" : "Mark Done"}</span>
                      </button>
                    </div>
                  </div>

                  {isEditing && (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        aria-label={`Observation for Week ${ms.week_number}`}
                        value={noteDrafts[ms.id] ?? ""}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({
                            ...prev,
                            [ms.id]: e.target.value,
                          }))
                        }
                        placeholder="Manager observation..."
                        className="flex-1 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs text-[#171a1b] focus:border-[#171a1b] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() =>
                          handleUpdateMilestone(
                            ms.id,
                            undefined,
                            noteDrafts[ms.id] ?? ""
                          )
                        }
                        className="rounded-lg bg-[#171a1b] px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <details className="rounded-xl border border-neutral-200 bg-neutral-50/70 px-4 py-2.5 text-xs">
            <summary className="cursor-pointer font-medium text-[#171a1b] select-none">
              Manager support &amp; next review checkpoints
            </summary>
            <div className="mt-2.5 grid gap-3 md:grid-cols-2 text-[#524F4C]">
              <div>
                <div className="font-semibold text-[#171a1b] mb-1">
                  Manager Support
                </div>
                <ul className="list-disc pl-4 space-y-0.5">
                  {savedPlan.plan.plan_json.managerSupportRequired.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-semibold text-[#171a1b] mb-1">
                  Next Review Checkpoints
                </div>
                <ul className="list-disc pl-4 space-y-0.5">
                  {savedPlan.plan.plan_json.nextReviewCheckpoints.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            </div>
          </details>
        </section>
      ) : (
        !simulation && (
          <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center space-y-2">
            <IconTarget className="mx-auto h-6 w-6 text-[#355C8C]" />
            <p className="text-sm font-medium text-[#171a1b]">
              Ready to simulate growth for {employee.name}
            </p>
            <p className="text-xs text-[#524F4C] max-w-md mx-auto">
              Click <strong>Simulate Growth</strong> to analyze review evidence, compare two strategies, and create a 30-day plan.
            </p>
          </div>
        )
      )}
    </div>
  );
}
