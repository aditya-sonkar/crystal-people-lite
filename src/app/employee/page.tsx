"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CrystalLogoIcon,
  IconAlertCircle,
  IconCalendarCheck,
  IconClipboard,
  IconClock,
  IconHome,
  IconQuotes,
  IconSignOut,
  IconSparkle,
  IconSpinner,
  IconTarget,
  IconTrendDown,
  IconTrendUp,
} from "@/components/Icons";
import { SetupBanner } from "@/components/SetupBanner";
import {
  clearStoredUser,
  formatMonthLabel,
  getInitials,
  useSessionUser,
} from "@/lib/auth";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { AIDigestResult, Review } from "@/lib/types";

type EmployeeTab = "overview" | "digest";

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
  const offset =
    circumference - (Math.min(100, Math.max(0, percent)) / 100) * circumference;

  return (
    <svg
      width={size}
      height={size}
      className="-rotate-90 shrink-0"
      aria-hidden="true"
    >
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

function scoreBadgeStyle(score: number): string {
  if (score >= 4.5) return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (score >= 3.5) return "border-[#C9DAF0] bg-[#EAF1FA] text-[#264E82]";
  if (score >= 2.5) return "border-amber-200 bg-amber-50 text-amber-800";
  return "border-rose-200 bg-rose-50 text-rose-800";
}

function formatUpdatedTimestamp(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "Updated recently";
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function EmployeeDashboardPage() {
  const router = useRouter();
  const user = useSessionUser();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState<boolean>(() => isSupabaseConfigured());
  const [activeTab, setActiveTab] = useState<EmployeeTab>("overview");

  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiDigest, setAiDigest] = useState<AIDigestResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    if (user === undefined) return;
    if (user === null) {
      router.replace("/");
      return;
    }
    if (user.role === "manager") {
      router.replace("/manager");
      return;
    }
    if (!isSupabaseConfigured()) return;

    let active = true;
    const supabase = getSupabaseClient();
    supabase
      .from("reviews")
      .select("*")
      .eq("employee_id", user.id)
      .order("review_month", { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        if (!error && data) {
          setReviews(data as Review[]);
        }
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, router]);

  const stats = useMemo(() => {
    if (reviews.length === 0) {
      return {
        avgOverallNum: 0,
        avgOverall: "—",
        bestMetric: "—",
        latestScore: "—",
        latestMonthLabel: "No reviews yet",
        delta: null as number | null,
        outAvg: 0,
        attAvg: 0,
        teamAvg: 0,
      };
    }

    const total = reviews.reduce((acc, r) => acc + Number(r.overall_score), 0);
    const avgOverallNum = total / reviews.length;
    const avgOverall = avgOverallNum.toFixed(2);

    const outAvg =
      reviews.reduce((acc, r) => acc + r.output_quality, 0) / reviews.length;
    const attAvg =
      reviews.reduce((acc, r) => acc + r.attendance, 0) / reviews.length;
    const teamAvg =
      reviews.reduce((acc, r) => acc + r.teamwork, 0) / reviews.length;

    const dims = [
      { name: "Output Quality", val: outAvg },
      { name: "Attendance", val: attAvg },
      { name: "Teamwork", val: teamAvg },
    ].sort((a, b) => b.val - a.val);

    const latest = Number(reviews[0].overall_score);
    const prev = reviews[1] ? Number(reviews[1].overall_score) : null;
    const delta = prev !== null ? Number((latest - prev).toFixed(2)) : null;

    return {
      avgOverallNum,
      avgOverall,
      bestMetric: `${dims[0].name} (${dims[0].val.toFixed(1)})`,
      latestScore: latest.toFixed(2),
      latestMonthLabel: formatMonthLabel(reviews[0].review_month),
      delta,
      outAvg,
      attAvg,
      teamAvg,
    };
  }, [reviews]);

  const chronological = useMemo(
    () => [...reviews].sort((a, b) => a.review_month.localeCompare(b.review_month)),
    [reviews]
  );

  const handleGenerateDigest = async () => {
    if (!user || reviews.length === 0) return;

    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch("/api/ai/digest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeName: user.name,
          title: user.title,
          reviews,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate growth digest.");
      }
      setAiDigest(data as AIDigestResult);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : "Could not generate AI Growth Digest."
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleSwitchUser = () => {
    clearStoredUser();
    router.push("/");
  };

  if (!user) return null;

  const avgPercent = (stats.avgOverallNum / 5) * 100;

  return (
    <div className="min-h-screen bg-white text-[#171a1b] lg:flex">
      {/* Left Sidebar (Desktop) */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between border-r border-neutral-200 bg-white px-4 py-5 lg:sticky lg:top-0 lg:h-screen">
        <div className="space-y-7">
          <Link
            href="/"
            className="flex items-center gap-2.5 px-2.5 py-1 rounded-lg hover:bg-neutral-100 transition-colors"
            title="Go to Crystal People home"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#171a1b] text-white">
              <CrystalLogoIcon className="h-4 w-4" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-[#171a1b]">
              Crystal People
            </span>
          </Link>

          <nav className="space-y-1">
            <button
              type="button"
              onClick={() => setActiveTab("overview")}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                activeTab === "overview"
                  ? "bg-[#EAF1FA] text-[#264E82]"
                  : "text-[#524F4C] hover:bg-neutral-100 hover:text-[#171a1b]"
              }`}
            >
              <IconHome className="h-4 w-4" />
              <span>Overview &amp; Timeline</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("digest")}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                activeTab === "digest"
                  ? "bg-[#EAF1FA] text-[#264E82]"
                  : "text-[#524F4C] hover:bg-neutral-100 hover:text-[#171a1b]"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <IconSparkle className="h-4 w-4" />
                <span>AI Growth Digest</span>
              </span>
              {aiDigest && (
                <span className="rounded-full bg-[#E6EEF7] px-1.5 py-0.5 text-[10px] font-semibold text-[#264E82]">
                  Ready
                </span>
              )}
            </button>
          </nav>
        </div>

        <div className="space-y-2 border-t border-neutral-200 pt-4">
          <button
            type="button"
            onClick={handleSwitchUser}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-[#524F4C] hover:bg-neutral-100 hover:text-[#171a1b] transition-colors"
          >
            <IconSignOut className="h-4 w-4" />
            <span>Switch User</span>
          </button>

          <div className="flex items-center gap-2.5 rounded-xl px-2.5 py-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#264E82] text-xs font-semibold text-white">
              {getInitials(user.name)}
            </div>
            <div className="min-w-0">
              <div className="truncate text-[13px] font-semibold text-[#171a1b]">
                {user.name}
              </div>
              <div className="truncate text-[11px] text-[#524F4C]">
                {user.title} · {user.department}
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="flex items-center justify-between border-b border-neutral-200 bg-white px-4 py-3 lg:hidden">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#171a1b] text-white">
            <CrystalLogoIcon className="h-4 w-4" />
          </span>
          <span className="text-sm font-semibold text-[#171a1b]">
            Crystal People
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setActiveTab(activeTab === "overview" ? "digest" : "overview")
            }
            className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-xs font-medium text-[#171a1b]"
          >
            {activeTab === "overview" ? "AI Digest" : "Timeline"}
          </button>
          <button
            type="button"
            onClick={handleSwitchUser}
            className="rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-[#524F4C]"
          >
            Switch
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 px-5 py-6 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-[1040px] space-y-6">
          {!isSupabaseConfigured() && <SetupBanner />}

          {/* Ongoing / Latest Activity Card */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="font-heading text-lg font-medium text-[#171a1b]">
                Ongoing activities
              </h1>
              <span className="text-xs text-[#524F4C]">
                {user.name} · {user.title} ({user.department})
              </span>
            </div>

            <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5">
                <ProgressRing percent={avgPercent} />
                <div>
                  <div className="text-sm font-medium text-[#171a1b]">
                    Monthly performance check-ins · {stats.latestMonthLabel}
                  </div>
                  <div className="text-xs text-[#524F4C]">
                    {reviews.length} check-in{reviews.length === 1 ? "" : "s"} recorded
                    {stats.avgOverall !== "—" && ` · Average score ${stats.avgOverall} / 5.0`}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGenerateDigest}
                disabled={aiLoading || reviews.length === 0}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#355C8C] bg-[#355C8C] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#264E82] disabled:opacity-50 transition-colors shrink-0"
              >
                {aiLoading ? (
                  <IconSpinner className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <IconSparkle className="h-3.5 w-3.5" />
                )}
                <span>
                  {aiLoading
                    ? "Synthesizing..."
                    : aiDigest
                    ? "Refresh AI Digest"
                    : "Generate AI Growth Digest"}
                </span>
              </button>
            </div>
          </section>

          {/* AI Error */}
          {aiError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
              <IconAlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{aiError}</span>
            </div>
          )}

          {/* AI Growth Digest Card (shown whenever generated, or inside AI Digest tab) */}
          {(aiDigest || activeTab === "digest") && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-lg font-medium text-[#171a1b]">
                  AI Growth Digest
                </h2>
                {aiDigest && (
                  <span className="text-xs text-[#524F4C]">
                    Based on {reviews.length} check-in{reviews.length === 1 ? "" : "s"}
                  </span>
                )}
              </div>

              {aiDigest ? (
                <div className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4">
                  <div>
                    <div className="text-xs font-semibold text-[#264E82]">
                      {aiDigest.headline}
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#524F4C]">
                      {aiDigest.trendSummary}
                    </p>
                  </div>

                  <div className="grid gap-3 md:grid-cols-3">
                    <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                        Consistent Strength
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#524F4C]">
                        {aiDigest.topStrength}
                      </p>
                    </div>

                    <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                        Watch-out / Stretch
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#524F4C]">
                        {aiDigest.watchOutArea}
                      </p>
                    </div>

                    <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                      <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#264E82]">
                        <IconTarget className="h-3.5 w-3.5" />
                        <span>Next Month Focus</span>
                      </div>
                      <ul className="mt-1.5 list-disc pl-4 space-y-1 text-xs text-[#524F4C]">
                        {aiDigest.nextMonthGoals.map((goal, idx) => (
                          <li key={idx}>{goal}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-8 text-center space-y-3">
                  <p className="text-sm text-[#524F4C]">
                    Click <strong>Generate AI Growth Digest</strong> above to synthesize your monthly check-in scores and manager comments into strengths and next-month goals.
                  </p>
                </div>
              )}
            </section>
          )}

          {/* Insights Section */}
          <section className="space-y-4">
            <h2 className="font-heading text-lg font-medium text-[#171a1b]">
              Insights
            </h2>

            {/* Top Row: KPI + Average Score Ring + 3 Dimension Split */}
            <div className="grid gap-4 md:grid-cols-12">
              <div className="md:col-span-4 rounded-xl border border-neutral-200 bg-white p-5 flex flex-col justify-between">
                <span className="text-xs font-medium text-[#524F4C]">
                  Average Overall Score
                </span>
                <div className="mt-3 text-3xl font-semibold tracking-tight text-[#171a1b]">
                  {stats.avgOverall}
                </div>
                <div className="mt-3 text-xs text-[#524F4C]">
                  Across {reviews.length} monthly check-in
                  {reviews.length === 1 ? "" : "s"}
                </div>
              </div>

              <div className="md:col-span-8 rounded-xl border border-neutral-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <ProgressRing percent={avgPercent} size={68} strokeWidth={8} />
                  <div>
                    <div className="text-xs font-medium text-[#524F4C]">
                      Latest Review ({stats.latestMonthLabel})
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="text-2xl font-semibold text-[#171a1b]">
                        {stats.latestScore}
                      </span>
                      {stats.delta !== null && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            stats.delta >= 0
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {stats.delta >= 0 ? (
                            <IconTrendUp className="h-3 w-3" />
                          ) : (
                            <IconTrendDown className="h-3 w-3" />
                          )}
                          {stats.delta > 0 ? `+${stats.delta}` : stats.delta}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-[#524F4C]">
                      Strongest: {stats.bestMetric}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4 border-t sm:border-t-0 sm:border-l border-neutral-200 pt-4 sm:pt-0 sm:pl-6">
                  <div>
                    <div className="text-[11px] text-[#524F4C]">Output</div>
                    <div className="mt-0.5 text-lg font-semibold text-[#171a1b]">
                      {reviews.length > 0 ? stats.outAvg.toFixed(1) : "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#524F4C]">Attendance</div>
                    <div className="mt-0.5 text-lg font-semibold text-[#171a1b]">
                      {reviews.length > 0 ? stats.attAvg.toFixed(1) : "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#524F4C]">Teamwork</div>
                    <div className="mt-0.5 text-lg font-semibold text-[#171a1b]">
                      {reviews.length > 0 ? stats.teamAvg.toFixed(1) : "—"}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Monthly Score Trend Bars */}
            {chronological.length > 0 && (
              <div className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-[#171a1b]">
                    Dimension scores by month
                  </span>
                  <span className="text-xs text-[#524F4C]">
                    Scale 1.0 – 5.0
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {chronological.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#171a1b]">
                          {formatMonthLabel(r.review_month)}
                        </span>
                        <span className="font-semibold text-[#264E82]">
                          {Number(r.overall_score).toFixed(2)}
                        </span>
                      </div>
                      <div className="space-y-1.5 text-[11px]">
                        {[
                          { label: "Output", val: r.output_quality },
                          { label: "Attend.", val: r.attendance },
                          { label: "Team", val: r.teamwork },
                        ].map((m) => (
                          <div key={m.label} className="flex items-center gap-2">
                            <span className="w-12 text-[#524F4C]">
                              {m.label}
                            </span>
                            <div className="h-2 flex-1 rounded-sm bg-[#D8E5F3] overflow-hidden">
                              <div
                                className="h-full bg-[#355C8C] transition-all"
                                style={{ width: `${(m.val / 5) * 100}%` }}
                              />
                            </div>
                            <span className="w-4 text-right font-medium text-[#171a1b]">
                              {m.val}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Chronological Review Timeline */}
          {activeTab === "overview" && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-lg font-medium text-[#171a1b]">
                  Performance &amp; feedback timeline
                </h2>
                <span className="text-xs text-[#524F4C]">
                  Newest first · Live performance records
                </span>
              </div>

              {loading ? (
                <div className="flex items-center justify-center rounded-xl border border-neutral-200 bg-white py-14 text-sm text-[#524F4C]">
                  <IconSpinner className="mr-2 h-4 w-4 animate-spin text-[#355C8C]" />
                  Loading your performance history...
                </div>
              ) : reviews.length === 0 ? (
                <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-10 text-center space-y-2">
                  <IconClipboard className="mx-auto h-7 w-7 text-[#524F4C]" />
                  <p className="text-sm font-medium text-[#171a1b]">
                    No monthly check-ins recorded yet
                  </p>
                  <p className="text-xs text-[#524F4C]">
                    Once your manager submits a review for you, it will appear here with scores and feedback.
                  </p>
                </div>
              ) : (
                <div className="relative space-y-3 pl-5 before:absolute before:left-[7px] before:top-3 before:bottom-3 before:w-[2px] before:bg-neutral-200">
                  {reviews.map((rev, idx) => (
                    <article
                      key={rev.id}
                      className="relative rounded-xl border border-neutral-200 bg-white p-5 transition-colors hover:border-neutral-300"
                    >
                      <span
                        className={`absolute -left-[20px] top-6 h-3 w-3 rounded-full border-2 border-white ring-2 ${
                          idx === 0
                            ? "bg-[#355C8C] ring-[#D8E5F3]"
                            : "bg-[#8A8580] ring-neutral-200"
                        }`}
                      />

                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <IconCalendarCheck className="h-4 w-4 text-[#355C8C]" />
                          <h3 className="font-heading text-base font-medium text-[#171a1b]">
                            {formatMonthLabel(rev.review_month)}
                          </h3>
                          {idx === 0 && (
                            <span className="rounded-full bg-[#EAF1FA] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#264E82]">
                              Latest
                            </span>
                          )}
                        </div>

                        <div
                          className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${scoreBadgeStyle(
                            Number(rev.overall_score)
                          )}`}
                        >
                          Overall {Number(rev.overall_score).toFixed(2)} / 5
                        </div>
                      </div>

                      <div className="mt-3.5 grid gap-2 sm:grid-cols-3">
                        {[
                          { label: "Output Quality", val: rev.output_quality },
                          { label: "Attendance", val: rev.attendance },
                          { label: "Teamwork", val: rev.teamwork },
                        ].map((item) => (
                          <div
                            key={item.label}
                            className="flex items-center justify-between rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs"
                          >
                            <span className="text-[#524F4C]">{item.label}</span>
                            <span className="font-semibold text-[#171a1b]">
                              {item.val} / 5
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="mt-3.5 flex items-start gap-2.5 rounded-lg border border-neutral-200 bg-neutral-50 p-3.5 text-sm leading-relaxed text-[#171a1b]/90">
                        <IconQuotes className="mt-0.5 h-4 w-4 shrink-0 text-[#524F4C]" />
                        <p>{rev.comment}</p>
                      </div>

                      <div className="mt-2.5 flex items-center justify-end gap-1.5 text-[11px] text-[#524F4C]">
                        <IconClock className="h-3.5 w-3.5" />
                        <span>
                          Updated{" "}
                          {formatUpdatedTimestamp(
                            rev.updated_at || rev.created_at
                          )}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
