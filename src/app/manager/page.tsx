"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CrystalLogoIcon,
  IconAlertCircle,
  IconCalendarCheck,
  IconCheckCircle,
  IconClipboard,
  IconHome,
  IconSearch,
  IconSend,
  IconSignOut,
  IconSliders,
  IconSparkle,
  IconSpinner,
  IconTarget,
} from "@/components/Icons";
import { GrowthSimulator } from "@/components/GrowthSimulator";
import { ScoreSelector } from "@/components/ScoreSelector";
import { SetupBanner } from "@/components/SetupBanner";
import {
  HARDCODED_ROSTER,
  clearStoredUser,
  formatMonthLabel,
  getAvailableMonths,
  getCurrentMonthKey,
  getInitials,
  useSessionUser,
} from "@/lib/auth";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { AICoachResult, Employee, Review } from "@/lib/types";

type RosterFilter = "all" | "pending" | "reviewed";
type ManagerTab = "overview" | "review" | "simulator";

function ProgressRing({
  percent,
  size = 44,
  strokeWidth = 5,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, percent)) / 100) * circumference;

  return (
    <svg width={size} height={size} className="-rotate-90 shrink-0" aria-hidden="true">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#E6EEF7"
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#355C8C"
        strokeWidth={strokeWidth}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        className="transition-all duration-300"
      />
    </svg>
  );
}

export default function ManagerDashboardPage() {
  const router = useRouter();
  const user = useSessionUser();
  const [employees, setEmployees] = useState<Employee[]>(
    HARDCODED_ROSTER.filter((e) => e.role === "employee")
  );
  const [reviews, setReviews] = useState<Review[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>("2026-12");
  const [months, setMonths] = useState<string[]>([
    "2026-12",
    "2026-11",
    "2026-10",
    "2026-09",
  ]);
  const [selectedEmpId, setSelectedEmpId] = useState<string>("emp-01");
  const [activeTab, setActiveTab] = useState<ManagerTab>("overview");

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<RosterFilter>("all");

  // Form state
  const [outputQuality, setOutputQuality] = useState<number>(4);
  const [attendance, setAttendance] = useState<number>(4);
  const [teamwork, setTeamwork] = useState<number>(4);
  const [comment, setComment] = useState<string>("");

  // Async & AI states
  const [loadingData, setLoadingData] = useState<boolean>(() => isSupabaseConfigured());
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [saveMessage, setSaveMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiResult, setAiResult] = useState<AICoachResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const syncFormForSelection = (
    empId: string,
    month: string,
    allReviews: Review[]
  ) => {
    setAiResult(null);
    setAiError(null);
    setSaveMessage(null);
    const match = allReviews.find(
      (r) => r.employee_id === empId && r.review_month === month
    );
    if (match) {
      setOutputQuality(match.output_quality);
      setAttendance(match.attendance);
      setTeamwork(match.teamwork);
      setComment(match.comment);
    } else {
      setOutputQuality(4);
      setAttendance(4);
      setTeamwork(4);
      setComment("");
    }
  };

  useEffect(() => {
    if (user === undefined) return;
    if (user === null) {
      router.replace("/");
      return;
    }
    if (user.role !== "manager") {
      router.replace("/employee");
      return;
    }
    if (!isSupabaseConfigured()) return;

    let active = true;
    const currentMonth = getCurrentMonthKey();
    const dynamicMonths = Array.from(
      new Set([
        ...getAvailableMonths(),
        "2026-12",
        "2026-11",
        "2026-10",
        "2026-09",
      ])
    ).sort((a, b) => b.localeCompare(a));

    const supabase = getSupabaseClient();
    Promise.all([
      supabase
        .from("employees")
        .select("*")
        .eq("role", "employee")
        .order("id", { ascending: true }),
      supabase
        .from("reviews")
        .select("*")
        .order("review_month", { ascending: false }),
    ])
      .then(([empRes, revRes]) => {
        if (!active) return;
        if (!empRes.error && empRes.data && empRes.data.length > 0) {
          setEmployees(empRes.data as Employee[]);
        }
        if (!revRes.error && revRes.data) {
          const loaded = revRes.data as Review[];
          setMonths(dynamicMonths);
          setSelectedMonth(currentMonth);
          setReviews(loaded);
          syncFormForSelection(selectedEmpId, currentMonth, loaded);
        }
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });

    return () => {
      active = false;
    };
    // Initial fetch runs once on authenticated manager mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, router]);

  const monthReviewsByEmp = useMemo(() => {
    const map = new Map<string, Review>();
    for (const r of reviews) {
      if (r.review_month === selectedMonth) {
        map.set(r.employee_id, r);
      }
    }
    return map;
  }, [reviews, selectedMonth]);

  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === selectedEmpId) ?? employees[0],
    [employees, selectedEmpId]
  );

  const existingReview = selectedEmployee
    ? monthReviewsByEmp.get(selectedEmployee.id)
    : undefined;

  const previousReview = useMemo(() => {
    if (!selectedEmployee) return null;
    return (
      reviews
        .filter(
          (r) =>
            r.employee_id === selectedEmployee.id &&
            r.review_month < selectedMonth
        )
        .sort((a, b) => b.review_month.localeCompare(a.review_month))[0] ?? null
    );
  }, [reviews, selectedEmployee, selectedMonth]);

  const handleSelectMonth = (month: string) => {
    setSelectedMonth(month);
    syncFormForSelection(selectedEmpId, month, reviews);
  };

  const handleSelectEmployee = (empId: string) => {
    setSelectedEmpId(empId);
    syncFormForSelection(empId, selectedMonth, reviews);
    setActiveTab((prev) => (prev === "simulator" ? "simulator" : "review"));
  };

  const handleReviewNextPending = () => {
    const nextPending = employees.find((e) => !monthReviewsByEmp.has(e.id));
    if (nextPending) {
      handleSelectEmployee(nextPending.id);
    } else {
      setActiveTab("review");
    }
  };

  const handleLogout = () => {
    clearStoredUser();
    router.push("/");
  };

  const reviewedCount = monthReviewsByEmp.size;
  const totalEmployees = employees.length;
  const pendingCount = Math.max(0, totalEmployees - reviewedCount);
  const progressPct =
    totalEmployees > 0 ? Math.round((reviewedCount / totalEmployees) * 100) : 0;

  // Insights metrics for selected month
  const insights = useMemo(() => {
    const monthRevs = Array.from(monthReviewsByEmp.values());
    const count = monthRevs.length;

    const avgOut = count
      ? (monthRevs.reduce((a, r) => a + r.output_quality, 0) / count).toFixed(1)
      : "—";
    const avgAtt = count
      ? (monthRevs.reduce((a, r) => a + r.attendance, 0) / count).toFixed(1)
      : "—";
    const avgTeam = count
      ? (monthRevs.reduce((a, r) => a + r.teamwork, 0) / count).toFixed(1)
      : "—";

    const departments = Array.from(new Set(employees.map((e) => e.department)));
    const deptStats = departments.map((dept) => {
      const deptEmps = employees.filter((e) => e.department === dept);
      const deptRevs = deptEmps
        .map((e) => monthReviewsByEmp.get(e.id))
        .filter((r): r is Review => Boolean(r));
      const avg = deptRevs.length
        ? deptRevs.reduce((a, r) => a + Number(r.overall_score), 0) / deptRevs.length
        : 0;
      return {
        dept,
        reviewed: deptRevs.length,
        total: deptEmps.length,
        avg,
      };
    });

    return { avgOut, avgAtt, avgTeam, deptStats, deptCount: departments.length };
  }, [employees, monthReviewsByEmp]);

  const filteredRoster = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      const isReviewed = monthReviewsByEmp.has(emp.id);
      if (filter === "pending" && isReviewed) return false;
      if (filter === "reviewed" && !isReviewed) return false;
      if (!q) return true;
      return (
        emp.name.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q) ||
        emp.title.toLowerCase().includes(q)
      );
    });
  }, [employees, monthReviewsByEmp, filter, search]);

  const liveAverage = ((outputQuality + attendance + teamwork) / 3).toFixed(2);

  const handleRunAICoach = async () => {
    if (!selectedEmployee) return;
    if (!comment.trim()) {
      setAiError("Write a short draft comment first so AI Coach can check score alignment.");
      return;
    }

    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch("/api/ai/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeName: selectedEmployee.name,
          department: selectedEmployee.department,
          outputQuality,
          attendance,
          teamwork,
          comment,
          previousReview: previousReview
            ? {
                review_month: previousReview.review_month,
                overall_score: Number(previousReview.overall_score),
                comment: previousReview.comment,
              }
            : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to analyze feedback.");
      }
      setAiResult(data as AICoachResult);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "AI Coach request failed.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedEmployee) return;

    if (!isSupabaseConfigured()) {
      setSaveMessage({
        type: "error",
        text: "Database is not configured. Add environment keys in .env.local to save reviews.",
      });
      return;
    }

    if (!comment.trim()) {
      setSaveMessage({
        type: "error",
        text: "Please enter a written comment before submitting.",
      });
      return;
    }

    setSubmitting(true);
    setSaveMessage(null);
    try {
      const supabase = getSupabaseClient();
      const payload = {
        employee_id: selectedEmployee.id,
        reviewer_id: user.id,
        review_month: selectedMonth,
        output_quality: outputQuality,
        attendance,
        teamwork,
        comment: comment.trim(),
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from("reviews")
        .upsert(payload, { onConflict: "employee_id,review_month" })
        .select()
        .single();

      if (error) throw error;

      const saved = data as Review;
      setReviews((prev) => {
        const without = prev.filter(
          (r) =>
            !(
              r.employee_id === saved.employee_id &&
              r.review_month === saved.review_month
            )
        );
        return [saved, ...without];
      });

      setSaveMessage({
        type: "success",
        text: `${existingReview ? "Updated" : "Submitted"} ${formatMonthLabel(
          selectedMonth
        )} review for ${selectedEmployee.name}.`,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err !== null && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to save review.";
      setSaveMessage({
        type: "error",
        text: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white text-[#171a1b]">
      {/* Mobile Header */}
      <header className="flex lg:hidden items-center justify-between border-b border-neutral-200 bg-white px-4 py-3">
        <Link href="/" className="flex items-center gap-2 text-[#171a1b]">
          <CrystalLogoIcon className="h-6 w-6" />
          <span className="font-bold text-base">Crystal People</span>
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab(activeTab === "overview" ? "review" : "overview")}
            className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-semibold text-[#171a1b]"
          >
            {activeTab === "overview" ? "Open Review" : "Overview"}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-full bg-[#171a1b] px-3 py-1.5 text-xs font-medium text-white"
          >
            Switch
          </button>
        </div>
      </header>

      {/* Left Sidebar (Reference SaaS Layout) */}
      <aside className="hidden lg:flex lg:w-64 shrink-0 flex-col justify-between border-r border-neutral-200 bg-white p-4 sticky top-0 h-screen">
        <div className="space-y-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 px-2 py-1 text-[#171a1b]"
          >
            <CrystalLogoIcon className="h-6 w-6 text-[#171a1b]" />
            <span className="text-base font-bold tracking-tight">
              Crystal People
            </span>
          </Link>

          <nav className="space-y-1 text-sm">
            <button
              type="button"
              onClick={() => setActiveTab("overview")}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 font-medium transition cursor-pointer ${
                activeTab === "overview"
                  ? "bg-[#EAF1FA] text-[#264E82]"
                  : "text-[#524F4C] hover:bg-neutral-100 hover:text-[#171a1b]"
              }`}
            >
              <IconHome className="h-4 w-4 shrink-0" />
              <span>Home</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("review")}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 font-medium transition cursor-pointer ${
                activeTab === "review"
                  ? "bg-[#EAF1FA] text-[#264E82]"
                  : "text-[#524F4C] hover:bg-neutral-100 hover:text-[#171a1b]"
              }`}
            >
              <IconClipboard className="h-4 w-4 shrink-0" />
              <span>Performance review</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("simulator")}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 font-medium transition cursor-pointer ${
                activeTab === "simulator"
                  ? "bg-[#EAF1FA] text-[#264E82]"
                  : "text-[#524F4C] hover:bg-neutral-100 hover:text-[#171a1b]"
              }`}
            >
              <IconTarget className="h-4 w-4 shrink-0" />
              <span>Growth simulator</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFilter("pending");
                handleReviewNextPending();
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 font-medium text-[#524F4C] transition hover:bg-neutral-100 hover:text-[#171a1b] cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <IconSliders className="h-4 w-4 shrink-0" />
                <span>Pending queue</span>
              </span>
              <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-[#171a1b]">
                {pendingCount}
              </span>
            </button>
          </nav>
        </div>

        <div className="space-y-3 border-t border-neutral-200 pt-4">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[#524F4C] transition hover:bg-neutral-100 hover:text-[#171a1b] cursor-pointer"
          >
            <IconSignOut className="h-4 w-4" />
            <span>Switch User</span>
          </button>

          <div className="flex items-center gap-2.5 px-2 pt-1">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#171a1b] text-xs font-semibold text-white">
              {getInitials(user.name)}
            </div>
            <div className="min-w-0 leading-tight">
              <div className="truncate text-xs font-semibold text-[#171a1b]">
                {user.name}
              </div>
              <div className="truncate text-[11px] text-[#524F4C]">
                {user.title}
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Center Workspace */}
      <main className="flex-1 min-w-0 px-4 py-6 sm:px-7 lg:py-8 space-y-7">
        {!isSupabaseConfigured() && <SetupBanner />}

        {/* Top Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("overview")}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                activeTab === "overview"
                  ? "bg-[#171a1b] text-white"
                  : "border border-neutral-200 bg-white text-[#524F4C] hover:text-[#171a1b]"
              }`}
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("review")}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                activeTab === "review"
                  ? "bg-[#171a1b] text-white"
                  : "border border-neutral-200 bg-white text-[#524F4C] hover:text-[#171a1b]"
              }`}
            >
              Score &amp; AI Coach
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("simulator")}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                activeTab === "simulator"
                  ? "bg-[#171a1b] text-white"
                  : "border border-neutral-200 bg-white text-[#524F4C] hover:text-[#171a1b]"
              }`}
            >
              Growth Simulator
            </button>
          </div>

          <div className="flex items-center gap-2">
            <IconCalendarCheck className="h-4 w-4 text-[#524F4C]" />
            <select
              value={selectedMonth}
              onChange={(e) => handleSelectMonth(e.target.value)}
              aria-label="Select review month"
              className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#171a1b] focus:border-[#171a1b] focus:outline-none cursor-pointer"
            >
              {months.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {activeTab === "overview" ? (
          <div className="space-y-7">
            {/* Ongoing Activities Section (matches screenshot top cards) */}
            <section className="space-y-3">
              <h1 className="font-heading text-xl font-medium text-[#171a1b]">
                Ongoing activities
              </h1>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-4 sm:px-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                  <div className="flex items-center gap-4">
                    <ProgressRing percent={progressPct} />
                    <div>
                      <div className="text-sm font-semibold text-[#171a1b]">
                        Monthly performance review · {formatMonthLabel(selectedMonth)}
                      </div>
                      <div className="mt-0.5 text-xs text-[#524F4C]">
                        {reviewedCount} of {totalEmployees} completed ({progressPct}%)
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("review")}
                    className="rounded-lg border border-neutral-200 bg-white px-4 py-1.5 text-xs font-semibold text-[#171a1b] transition hover:bg-neutral-50 cursor-pointer"
                  >
                    Open
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-4 sm:px-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                  <div className="flex items-center gap-4">
                    <ProgressRing
                      percent={
                        totalEmployees > 0
                          ? Math.round(((totalEmployees - pendingCount) / totalEmployees) * 100)
                          : 0
                      }
                    />
                    <div>
                      <div className="text-sm font-semibold text-[#171a1b]">
                        Pending team check-ins
                      </div>
                      <div className="mt-0.5 text-xs text-[#524F4C]">
                        {pendingCount === 0
                          ? "All 20 team members reviewed for this month"
                          : `${pendingCount} team members awaiting review`}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleReviewNextPending}
                    className="rounded-lg border border-neutral-200 bg-white px-4 py-1.5 text-xs font-semibold text-[#171a1b] transition hover:bg-neutral-50 cursor-pointer"
                  >
                    {pendingCount === 0 ? "View" : "Review Next"}
                  </button>
                </div>
              </div>
            </section>

            {/* Insights Section (matches screenshot Insights + Donut + Bars) */}
            <section className="space-y-3">
              <h2 className="font-heading text-xl font-medium text-[#171a1b]">
                Insights
              </h2>

              {/* Row 1: Employees count + Completion Donut */}
              <div className="grid gap-3 sm:grid-cols-12">
                <div className="sm:col-span-4 rounded-2xl border border-neutral-200 bg-white p-5 flex flex-col justify-between">
                  <div className="text-xs font-medium text-[#524F4C]">
                    Employees
                  </div>
                  <div className="mt-3 text-3xl font-bold text-[#171a1b]">
                    {totalEmployees}
                  </div>
                  <div className="mt-2 text-[11px] font-medium text-emerald-700">
                    {insights.deptCount} departments active
                  </div>
                </div>

                <div className="sm:col-span-8 rounded-2xl border border-neutral-200 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#524F4C]">
                      <span className="h-2.5 w-2.5 rounded-xs bg-[#355C8C]" />
                      Reviewed
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="text-2xl font-bold text-[#171a1b]">
                        {progressPct}%
                      </span>
                      <span className="text-sm text-[#524F4C]">
                        {reviewedCount}
                      </span>
                    </div>
                  </div>

                  <ProgressRing percent={progressPct} size={64} strokeWidth={9} />

                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#524F4C]">
                      <span className="h-2.5 w-2.5 rounded-xs bg-[#C8D8EC]" />
                      Pending
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="text-2xl font-bold text-[#171a1b]">
                        {100 - progressPct}%
                      </span>
                      <span className="text-sm text-[#524F4C]">
                        {pendingCount}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 2: 3 Dimension Averages */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-neutral-200 bg-white p-4">
                  <div className="text-xs font-medium text-[#524F4C]">
                    Output quality | Avg
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[#171a1b]">
                    {insights.avgOut}
                    <span className="text-xs font-normal text-[#524F4C]"> / 5</span>
                  </div>
                  <div className="mt-1.5 text-[11px] text-[#524F4C]">
                    across {reviewedCount} reviews
                  </div>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-white p-4">
                  <div className="text-xs font-medium text-[#524F4C]">
                    Attendance | Avg
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[#171a1b]">
                    {insights.avgAtt}
                    <span className="text-xs font-normal text-[#524F4C]"> / 5</span>
                  </div>
                  <div className="mt-1.5 text-[11px] text-[#524F4C]">
                    reliability &amp; syncs
                  </div>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-white p-4">
                  <div className="text-xs font-medium text-[#524F4C]">
                    Teamwork | Avg
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[#171a1b]">
                    {insights.avgTeam}
                    <span className="text-xs font-normal text-[#524F4C]"> / 5</span>
                  </div>
                  <div className="mt-1.5 text-[11px] text-[#524F4C]">
                    peer collaboration
                  </div>
                </div>
              </div>

              {/* Row 3: Department Score Breakdown Bars (like Pay quartiles) */}
              <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-sans text-sm font-semibold text-[#171a1b]">
                    Department check-in scores
                  </h3>
                  <span className="text-xs text-[#524F4C]">
                    {formatMonthLabel(selectedMonth)}
                  </span>
                </div>

                <div className="space-y-3">
                  {insights.deptStats.map((d) => {
                    const scorePct = d.avg > 0 ? Math.round((d.avg / 5) * 100) : 0;
                    return (
                      <div
                        key={d.dept}
                        className="grid grid-cols-12 items-center gap-3 text-xs"
                      >
                        <span className="col-span-3 font-medium text-[#171a1b] truncate">
                          {d.dept}
                        </span>
                        <span className="col-span-2 text-right font-semibold text-[#524F4C]">
                          {d.avg > 0 ? d.avg.toFixed(1) : "—"}
                        </span>
                        <div className="col-span-5 h-3 overflow-hidden rounded-sm bg-[#D8E5F3]">
                          <div
                            className="h-full bg-[#355C8C] transition-all duration-300"
                            style={{ width: `${scorePct}%` }}
                          />
                        </div>
                        <span className="col-span-2 text-right text-[#524F4C]">
                          {d.reviewed}/{d.total}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        ) : activeTab === "review" ? (
          /* Performance Review Scoring + AI Coach Workspace */
          selectedEmployee && (
            <form
              onSubmit={handleSubmitReview}
              className="rounded-3xl border border-neutral-200 bg-white p-5 sm:p-7 space-y-5"
            >
              {/* Employee Header */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#171a1b] text-sm font-semibold text-white">
                    {getInitials(selectedEmployee.name)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h1 className="font-heading text-xl font-medium text-[#171a1b]">
                        {selectedEmployee.name}
                      </h1>
                      <span className="rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 text-xs font-medium text-[#524F4C]">
                        {selectedEmployee.department}
                      </span>
                    </div>
                    <p className="text-xs text-[#524F4C]">
                      {selectedEmployee.title} · Review Period:{" "}
                      <span className="font-semibold text-[#171a1b]">
                        {formatMonthLabel(selectedMonth)}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("simulator")}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#C9DAF0] bg-[#EAF1FA] px-3.5 py-2 text-xs font-semibold text-[#264E82] transition hover:bg-[#DCE8F7] cursor-pointer"
                  >
                    <IconTarget className="h-3.5 w-3.5" />
                    <span>Simulate Growth</span>
                  </button>
                  <div className="flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-100 px-4 py-2">
                    <span className="text-xs font-medium text-[#524F4C]">
                      Overall Score
                    </span>
                    <span className="text-lg font-bold text-[#171a1b]">
                      {liveAverage}
                    </span>
                    <span className="text-xs text-[#524F4C]">/ 5</span>
                  </div>
                </div>
              </div>

              {/* Previous Month Context */}
              {previousReview && (
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs text-[#524F4C]">
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2 font-semibold text-[#171a1b]">
                    <span>
                      Last Check-in ({formatMonthLabel(previousReview.review_month)})
                    </span>
                    <span className="font-medium text-[#524F4C]">
                      <span className="font-semibold text-[#171a1b]">
                        Overall {Number(previousReview.overall_score).toFixed(2)}/5
                      </span>{" "}
                      · Output {previousReview.output_quality} · Attendance{" "}
                      {previousReview.attendance} · Teamwork {previousReview.teamwork}
                    </span>
                  </div>
                  <p className="italic text-[#524F4C]">
                    &ldquo;{previousReview.comment}&rdquo;
                  </p>
                </div>
              )}

              {/* 3 Score Dimensions */}
              <div className="space-y-3">
                <ScoreSelector
                  label="Output Quality"
                  description="Accuracy, ownership, code/work craft, and timely delivery."
                  value={outputQuality}
                  onChange={setOutputQuality}
                />
                <ScoreSelector
                  label="Attendance & Reliability"
                  description="Punctuality, meeting presence, and proactive availability."
                  value={attendance}
                  onChange={setAttendance}
                />
                <ScoreSelector
                  label="Teamwork & Communication"
                  description="Collaboration, peer support, and clarity in async updates."
                  value={teamwork}
                  onChange={setTeamwork}
                />
              </div>

              {/* Written Comment + AI Coach */}
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="review-comment"
                    className="text-sm font-semibold text-[#171a1b]"
                  >
                    Written Manager Feedback
                  </label>

                  <button
                    type="button"
                    onClick={handleRunAICoach}
                    disabled={aiLoading}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-[#171a1b] transition hover:bg-neutral-50 disabled:opacity-60 cursor-pointer"
                  >
                    {aiLoading ? (
                      <IconSpinner className="h-3.5 w-3.5 text-[#355C8C]" />
                    ) : (
                      <IconSparkle className="h-3.5 w-3.5 text-[#355C8C]" />
                    )}
                    <span>
                      {aiLoading ? "Checking alignment..." : "AI Feedback Coach"}
                    </span>
                  </button>
                </div>

                <textarea
                  id="review-comment"
                  rows={4}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Write specific observations from this month, what went well, and 1-2 focus areas for next month..."
                  className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-sm text-[#171a1b] placeholder:text-[#524F4C]/80 focus:border-[#171a1b] focus:bg-white focus:outline-none"
                />

                {aiError && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                    <IconAlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <span>{aiError}</span>
                  </div>
                )}

                {aiResult && (
                  <div className="mt-3 rounded-xl border border-neutral-200 bg-white p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-2.5">
                      <div className="flex items-center gap-2">
                        <IconSparkle className="h-3.5 w-3.5 text-[#355C8C]" />
                        <span className="text-xs font-semibold text-[#171a1b]">
                          Feedback coach
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                            aiResult.alignmentStatus === "aligned"
                              ? "bg-emerald-50 text-emerald-700"
                              : aiResult.alignmentStatus === "minor_gap"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {aiResult.alignmentStatus === "aligned"
                            ? "Aligned"
                            : aiResult.alignmentStatus === "minor_gap"
                            ? "Minor gap"
                            : "Needs detail"}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#524F4C] tabular-nums">
                        Actionability {aiResult.actionabilityScore}/5
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed text-[#524F4C]">
                      {aiResult.alignmentNote}
                    </p>

                    <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3.5">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#524F4C]">
                          Suggested rewrite
                        </span>
                        <button
                          type="button"
                          onClick={() => setComment(aiResult.suggestedRewrite)}
                          className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-[#171a1b] transition hover:bg-neutral-100 cursor-pointer"
                        >
                          Use this draft
                        </button>
                      </div>
                      <p className="text-sm leading-relaxed text-[#171a1b]">
                        {aiResult.suggestedRewrite}
                      </p>
                    </div>

                    {aiResult.nextMonthFocus.length > 0 && (
                      <div className="text-xs text-[#524F4C]">
                        <span className="font-medium text-[#171a1b]">
                          Next month focus
                        </span>
                        <ul className="mt-1 list-disc pl-4 space-y-0.5">
                          {aiResult.nextMonthFocus.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {saveMessage && (
                <div
                  className={`flex items-center gap-2 rounded-xl border p-3 text-sm font-medium ${
                    saveMessage.type === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  {saveMessage.type === "success" ? (
                    <IconCheckCircle className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <IconAlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                  )}
                  <span>{saveMessage.text}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs text-[#524F4C]">
                  {existingReview
                    ? `Last saved ${new Date(existingReview.updated_at).toLocaleString(
                        "en-IN",
                        {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        }
                      )}`
                    : "Not submitted yet for this month"}
                </span>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-full bg-[#171a1b] px-7 py-3 text-sm font-medium text-white transition hover:bg-neutral-800 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? (
                    <IconSpinner className="h-4 w-4" />
                  ) : (
                    <IconSend className="h-4 w-4" />
                  )}
                  <span>
                    {existingReview ? "Update Monthly Review" : "Submit Monthly Review"}
                  </span>
                </button>
              </div>
            </form>
          )
        ) : (
          selectedEmployee && (
            <GrowthSimulator
              employee={selectedEmployee}
              managerId={user.id}
              reviews={reviews}
              onOpenReviewForm={() => setActiveTab("review")}
            />
          )
        )}
      </main>

      {/* Right Column: Your employees (matches screenshot right rail) */}
      <aside className="w-full lg:w-80 xl:w-[340px] shrink-0 border-t lg:border-t-0 lg:border-l border-neutral-200 bg-white p-5 lg:h-screen lg:sticky lg:top-0 flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-heading text-lg font-medium text-[#171a1b]">
            Your employees
          </h2>
          {loadingData && <IconSpinner className="h-4 w-4 text-[#171a1b]" />}
        </div>

        <div className="relative mb-3">
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#524F4C]/60" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search team members"
            placeholder="Search team..."
            className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-2 pl-9 pr-3 text-xs text-[#171a1b] placeholder:text-[#524F4C]/80 focus:border-[#171a1b] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="mb-3 grid grid-cols-3 gap-1 rounded-xl bg-neutral-50 p-1 text-[11px] font-medium border border-neutral-200">
          {(
            [
              { key: "all", label: `All (${totalEmployees})` },
              { key: "pending", label: `Pending (${pendingCount})` },
              { key: "reviewed", label: `Done (${reviewedCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-lg py-1 transition cursor-pointer ${
                filter === tab.key
                  ? "bg-white text-[#171a1b] font-semibold shadow-xs"
                  : "text-[#524F4C] hover:text-[#171a1b]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="clean-scroll flex-1 space-y-1 overflow-y-auto pr-1 divide-y divide-neutral-200/70">
          {filteredRoster.map((emp) => {
            const rev = monthReviewsByEmp.get(emp.id);
            const isSelected = selectedEmployee?.id === emp.id && activeTab !== "overview";

            return (
              <button
                key={emp.id}
                type="button"
                onClick={() => handleSelectEmployee(emp.id)}
                className={`flex w-full items-center justify-between py-2.5 px-2 text-left transition cursor-pointer rounded-xl ${
                  isSelected ? "bg-[#EAF1FA]" : "hover:bg-neutral-50"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                      isSelected
                        ? "bg-[#355C8C] text-white"
                        : "bg-neutral-100 text-[#171a1b]"
                    }`}
                  >
                    {getInitials(emp.name)}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-[#171a1b]">
                      {emp.name}
                    </div>
                    <div className="truncate text-[11px] text-[#524F4C]">
                      {emp.title}
                    </div>
                  </div>
                </div>

                {rev && (
                  <span className="ml-2 shrink-0 text-xs font-medium text-neutral-500 tabular-nums">
                    {Number(rev.overall_score).toFixed(1)}
                  </span>
                )}
              </button>
            );
          })}
          {filteredRoster.length === 0 && (
            <p className="py-8 text-center text-xs text-[#524F4C]">
              No team members match this filter.
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}
