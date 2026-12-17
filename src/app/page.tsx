"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type Lenis from "lenis";
import {
  IconArrowRight,
  IconChartBar,
  IconCaretDown,
  IconCheckCircle,
  IconClose,
  IconDatabase,
  IconSearch,
  IconSparkle,
  IconTrendUp,
  IconTrophy,
  IconUsers,
} from "@/components/Icons";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { SetupBanner } from "@/components/SetupBanner";
import { HARDCODED_ROSTER, getInitials, setStoredUser } from "@/lib/auth";
import { Employee } from "@/lib/types";

const hasDatabaseConfig = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY)
);

type PersonaTab = "managers" | "employees" | "ai" | "leadership";

const FAQS = [
  {
    q: "How does monthly scoring work for managers?",
    a: "Managers select any of the 20 team members for the active month, score them 1–5 across Output Quality, Attendance, and Teamwork, add a written coaching comment, and submit. Last month's review stays visible inline for context.",
  },
  {
    q: "How is monthly review data persisted?",
    a: "Every monthly check-in is saved as one row in the PostgreSQL reviews table with employee_id, review_month, individual 1–5 scores, auto-computed overall_score, comment, and timestamps. A unique (employee_id, review_month) constraint prevents duplicate rows.",
  },
  {
    q: "Why did you integrate AI this way instead of a chatbot?",
    a: "Instead of decorative chat, AI solves two real check-in problems: auditing whether a manager's written comment matches their 1–5 numeric scores (with an SBI rewrite suggestion), and synthesizing an employee's multi-month review history into clear strengths and next-month focus areas.",
  },
  {
    q: "Do team members need a password to sign in?",
    a: "No. In this workspace, 1-click team login lets you sign in immediately as the Manager (Vikram Mehta) or any of the 20 team members.",
  },
];

export default function HomePage() {
  const router = useRouter();
  const [roster, setRoster] = useState<Employee[]>(HARDCODED_ROSTER);
  const [search, setSearch] = useState("");
  const [loadingRoster, setLoadingRoster] = useState(false);

  const [rosterOpen, setRosterOpen] = useState(false);
  const [activePersona, setActivePersona] = useState<PersonaTab>("managers");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    let active = true;
    let initialized = false;
    let instance: Lenis | null = null;

    const initLenis = () => {
      if (initialized || !active) return;
      initialized = true;
      import("lenis").then(({ default: LenisCtor }) => {
        if (!active) return;
        instance = new LenisCtor({
          lerp: 0.085,
          smoothWheel: true,
          autoRaf: true,
          anchors: { offset: -72 },
          allowNestedScroll: true,
        });
        lenisRef.current = instance;
      });
    };

    window.addEventListener("wheel", initLenis, { once: true, passive: true });
    window.addEventListener("touchstart", initLenis, { once: true, passive: true });
    window.addEventListener("keydown", initLenis, { once: true, passive: true });

    return () => {
      active = false;
      window.removeEventListener("wheel", initLenis);
      window.removeEventListener("touchstart", initLenis);
      window.removeEventListener("keydown", initLenis);
      instance?.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (rosterOpen) {
      lenisRef.current?.stop();
    } else {
      lenisRef.current?.start();
    }
  }, [rosterOpen]);

  useEffect(() => {
    if (!rosterOpen || !hasDatabaseConfig) return;

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;
    if (!url || !key) return;

    let active = true;
    const controller = new AbortController();

    fetch(`${url}/rest/v1/employees?select=*&order=id.asc`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data) && data.length > 0) {
          setRoster(data as Employee[]);
        }
      })
      .catch(() => {
        // Fallback silently to hardcoded roster
      })
      .finally(() => {
        if (active) setLoadingRoster(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [rosterOpen]);

  const manager = useMemo(
    () => roster.find((u) => u.role === "manager") ?? HARDCODED_ROSTER[0],
    [roster]
  );

  const employees = useMemo(
    () => roster.filter((u) => u.role === "employee"),
    [roster]
  );

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q) ||
        e.title.toLowerCase().includes(q)
    );
  }, [employees, search]);

  const enterAs = (user: Employee) => {
    setStoredUser(user);
    setRosterOpen(false);
    router.push(user.role === "manager" ? "/manager" : "/employee");
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#171a1b]">
      <Navbar
        user={null}
        onOpenRoster={() => setRosterOpen(true)}
        onEnterManager={() => enterAs(manager)}
      />

      {/* Clean 1-Click Account Switcher Dialog */}
      {rosterOpen && (
        <div
          onClick={() => setRosterOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Sign in to Crystal People"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-heading text-2xl font-medium text-[#171a1b]">
                  Sign in
                </h2>
                <p className="mt-0.5 text-xs text-[#524F4C]">
                  Click any team profile to open your workspace.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRosterOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[#524F4C] transition hover:bg-neutral-100 hover:text-[#171a1b] cursor-pointer"
              >
                <IconClose className="h-4 w-4" />
              </button>
            </div>

            {/* Manager 1-Click Card */}
            <button
              type="button"
              onClick={() => enterAs(manager)}
              className="group mt-5 flex w-full items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50/70 px-3.5 py-3 text-left transition hover:border-neutral-300 hover:bg-neutral-100/70 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#171a1b] text-xs font-semibold text-white">
                  {getInitials(manager.name)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-[#171a1b]">
                      {manager.name}
                    </span>
                    <span className="rounded-md bg-[#EAF1FA] px-2 py-0.5 text-[10px] font-semibold text-[#264E82]">
                      Manager
                    </span>
                  </div>
                  <div className="truncate text-xs text-[#524F4C]">
                    {manager.title} · {manager.department}
                  </div>
                </div>
              </div>
              <IconArrowRight className="h-4 w-4 shrink-0 text-[#524F4C] transition-transform group-hover:translate-x-0.5 group-hover:text-[#171a1b]" />
            </button>

            {/* Search */}
            <div className="relative mt-4">
              <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#524F4C]/70" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search team members by name, role, or department"
                placeholder="Search by name, role, or department..."
                className="w-full rounded-xl border border-neutral-200 bg-white py-2 pl-9 pr-3 text-xs text-[#171a1b] placeholder:text-[#524F4C]/80 focus:border-[#171a1b] focus:outline-none"
              />
            </div>

            <div className="mt-3 mb-1.5 flex items-center justify-between px-1 text-[11px] font-medium text-[#524F4C]">
              <span>Team members</span>
              <span>{filteredEmployees.length}</span>
            </div>

            {/* 1-Click Employee List */}
            <div
              data-lenis-prevent
              className="clean-scroll max-h-64 divide-y divide-neutral-100 overflow-y-auto pr-1"
            >
              {filteredEmployees.map((emp) => (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => enterAs(emp)}
                  className="group flex w-full items-center justify-between px-2 py-2.5 text-left transition hover:bg-neutral-50 rounded-lg cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-xs font-semibold text-[#171a1b]">
                      {getInitials(emp.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[#171a1b]">
                        {emp.name}
                      </div>
                      <div className="truncate text-xs text-[#524F4C]">
                        {emp.title} · {emp.department}
                      </div>
                    </div>
                  </div>
                  <IconArrowRight className="h-3.5 w-3.5 shrink-0 text-[#524F4C] opacity-0 transition group-hover:opacity-100 group-hover:translate-x-0.5" />
                </button>
              ))}
              {filteredEmployees.length === 0 && (
                <p className="py-8 text-center text-xs text-[#524F4C]">
                  No team members match &ldquo;{search}&rdquo;.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <main className="flex-1">
        {/* 1. Hero Section — Clean Editorial Match to Culture Amp */}
        <section id="platform" className="pt-8 pb-14 lg:pt-12 lg:pb-20">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
            {!hasDatabaseConfig && <SetupBanner />}

            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-10">
              {/* Left Editorial Copy */}
              <div className="lg:col-span-5 space-y-7">
                <h1 className="font-heading text-[44px] font-medium leading-[1.04] tracking-[-0.025em] text-[#171a1b] sm:text-[54px] lg:text-[60px]">
                  Make monthly check-ins your competitive advantage
                </h1>

                <p className="text-[17px] leading-[1.55] text-[#2d2b29]">
                  Powered by structured 1–5 scoring and AI coaching, Crystal
                  People gives you the insights and tools to drive performance,
                  alignment, and growth.
                </p>

                {/* Compact Dark Badge Metrics Row (G2 / Capterra style) */}
                <ul className="flex flex-wrap items-center gap-x-8 gap-y-3">
                  <li className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#171a1b] text-white">
                      <IconUsers className="h-4 w-4" />
                    </span>
                    <span className="text-xl font-bold text-[#171a1b]">20</span>
                    <span className="text-xs font-medium text-[#524F4C]">
                      team members
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#171a1b] text-white">
                      <IconChartBar className="h-4 w-4" />
                    </span>
                    <span className="text-xl font-bold text-[#171a1b]">3</span>
                    <span className="text-xs font-medium text-[#524F4C]">
                      scoring dimensions
                    </span>
                  </li>
                </ul>

                {/* Primary Black Pill + Quick Links */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => enterAs(manager)}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-[#171a1b] px-7 py-3.5 text-[15px] font-medium text-white transition hover:bg-neutral-800 cursor-pointer"
                  >
                    <span>Enter as Manager</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => enterAs(employees[0])}
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-[#171a1b] bg-white px-6 py-3.5 text-[15px] font-medium text-[#171a1b] transition hover:bg-neutral-100 cursor-pointer"
                  >
                    <span>Enter as Employee</span>
                  </button>
                </div>

                <div className="pt-0.5">
                  <button
                    type="button"
                    onClick={() => setRosterOpen(true)}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#171a1b] underline underline-offset-4 transition hover:opacity-70 cursor-pointer"
                  >
                    <span>
                      Or pick any of {employees.length} team members
                      {loadingRoster ? " (syncing...)" : ""}
                    </span>
                    <IconArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Right Column: Purple Studio Frame + Airy 2-Pane Check-in Mockup */}
              <div className="lg:col-span-7">
                <div className="group relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#6C46A4] via-[#7E57BA] to-[#4E2D7E] p-6 sm:p-10 shadow-lg transition hover:shadow-xl">
                  <button
                    type="button"
                    onClick={() => enterAs(manager)}
                    aria-label="Open Manager Check-in Console"
                    className="absolute inset-0 z-20 cursor-pointer rounded-[28px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171a1b]"
                  />
                  {/* Soft ambient studio highlight */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-white/15 blur-3xl"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-[#171a1b]/30 blur-3xl"
                  />

                  {/* White 2-Pane Floating Check-in Card (mirrors Culture Amp screenshot) */}
                  <div
                    aria-hidden="true"
                    className="relative z-10 grid grid-cols-1 sm:grid-cols-12 rounded-[22px] bg-white shadow-2xl overflow-hidden transition-transform duration-300 group-hover:-translate-y-0.5"
                  >
                    {/* Left Pane */}
                    <div className="sm:col-span-7 p-6 sm:p-7 flex flex-col justify-between border-b sm:border-b-0 sm:border-r border-neutral-200">
                      <div>
                        <div className="flex items-center gap-3">
                          <span className="font-heading text-xl font-medium text-[#171a1b]">
                            Aarav&apos;s Check-in
                          </span>
                          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-neutral-100 text-xs font-bold text-[#171a1b] ring-2 ring-neutral-200">
                            AS
                          </span>
                        </div>

                        <p className="mt-7 text-sm font-medium leading-snug text-[#171a1b]">
                          What could help Aarav grow to the next level?
                        </p>

                        <div className="mt-3 rounded-2xl border border-neutral-200 bg-white p-4 min-h-[116px] flex flex-col justify-between">
                          <span className="text-xs text-[#524F4C]">
                            Add feedback for Aarav...
                          </span>
                          <div className="flex items-center justify-between pt-4">
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#171a1b] text-[11px] font-semibold text-white">
                              VM
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF1FA] px-2.5 py-1 text-[11px] font-semibold text-[#264E82]">
                              <IconSparkle className="h-3 w-3" />
                              AI Coach Ready
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right Pane: Notes / Metrics + Floating Manager Cursor Tag */}
                    <div className="sm:col-span-5 p-6 sm:p-7 bg-white relative">
                      <div className="font-heading text-xl font-medium text-[#171a1b]">
                        Notes
                      </div>

                      <div className="mt-6 space-y-5">
                        <div>
                          <div className="text-xs font-semibold text-[#171a1b]">
                            Output Quality · 5/5
                          </div>
                          <div className="mt-2 h-2 w-full rounded-full bg-[#EAE6E2]" />
                          <div className="mt-1.5 h-2 w-4/5 rounded-full bg-[#EAE6E2]" />
                        </div>

                        <div>
                          <div className="text-xs font-semibold text-[#171a1b]">
                            Attendance · 5/5
                          </div>
                          <div className="mt-2 h-2 w-full rounded-full bg-[#EAE6E2]" />
                          <div className="mt-1.5 h-2 w-3/4 rounded-full bg-[#EAE6E2]" />
                        </div>

                        <div className="relative">
                          <div className="text-xs font-semibold text-[#171a1b]">
                            Teamwork · 5/5
                          </div>
                          <div className="mt-2 h-2 w-full rounded-full bg-[#EAE6E2]" />
                          <div className="mt-1.5 h-2 w-2/3 rounded-full bg-[#EAE6E2]" />

                          {/* Floating Coral Cursor Tag like "Olivia, Manager" */}
                          <div className="mt-2 inline-flex items-start gap-1">
                            <svg
                              viewBox="0 0 20 20"
                              className="h-4 w-4 -mt-1 text-[#F29C7E] drop-shadow-xs"
                              aria-hidden="true"
                            >
                              <path
                                fill="currentColor"
                                d="M3 2l14 6.5-6 2.1L8.9 17 3 2z"
                              />
                            </svg>
                            <span className="rounded-md bg-[#F6A68C] px-2.5 py-1 text-[11px] font-semibold text-[#171a1b] shadow-md">
                              Vikram, Manager
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. 3-Card Clean Highlights Strip */}
        <section id="highlights" className="bg-white py-14 lg:py-20">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
            <div className="grid gap-5 md:grid-cols-3">
              <div className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-7">
                <div>
                  <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white">
                    <IconChartBar className="h-5 w-5" />
                  </div>
                  <h2 className="font-heading text-2xl font-medium leading-snug text-[#171a1b]">
                    Score 20 team members with clarity
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#524F4C]">
                    Track monthly completion across Output Quality, Attendance, and
                    Teamwork in one streamlined manager console.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => enterAs(manager)}
                  className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#171a1b] underline underline-offset-4 hover:opacity-75 cursor-pointer w-fit"
                >
                  Explore Manager View <IconArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-7">
                <div>
                  <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#355C8C] text-white">
                    <IconSparkle className="h-5 w-5" />
                  </div>
                  <h2 className="font-heading text-2xl font-medium leading-snug text-[#171a1b]">
                    AI Coach that keeps feedback honest
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#524F4C]">
                    Catches mismatches between 1–5 scores and written comments,
                    suggesting constructive Situation–Behavior–Impact rewrites.
                  </p>
                </div>
                <a
                  href="#personas"
                  onClick={() => setActivePersona("ai")}
                  className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#171a1b] underline underline-offset-4 hover:opacity-75 w-fit"
                >
                  See AI Feedback Coach <IconArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-7">
                <div>
                  <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#171a1b] text-white">
                    <IconTrendUp className="h-5 w-5" />
                  </div>
                  <h2 className="font-heading text-2xl font-medium leading-snug text-[#171a1b]">
                    Growth happens between milestones
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#524F4C]">
                    Employees see every monthly score, manager note, and
                    AI-synthesized multi-month digest in a clean timeline.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => enterAs(employees[0])}
                  className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#171a1b] underline underline-offset-4 hover:opacity-75 cursor-pointer w-fit"
                >
                  Open Employee View <IconArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Persona Feature Set (Culture Amp `product-feature-set` bg-tan with underline tabs) */}
        <section id="personas" className="bg-white pb-16 lg:pb-24">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
            <div className="rounded-[28px] border border-neutral-200 bg-white px-6 py-10 sm:px-12 sm:py-14">
              {/* Underline Tabs */}
              <div className="mb-10 flex flex-wrap gap-7 border-b border-[#171a1b]/15">
                {(
                  [
                    { id: "managers", label: "Managers" },
                    { id: "employees", label: "Employees" },
                    { id: "ai", label: "AI Coach" },
                    { id: "leadership", label: "Data & Ops" },
                  ] as const
                ).map((tab) => {
                  const active = activePersona === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActivePersona(tab.id)}
                      className={`pb-3 text-sm sm:text-base font-semibold transition cursor-pointer border-b-2 -mb-px ${
                        active
                          ? "border-[#171a1b] text-[#171a1b]"
                          : "border-transparent text-[#524F4C] hover:text-[#171a1b]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Tab Content */}
              {activePersona === "managers" && (
                <div className="grid items-center gap-10 lg:grid-cols-12">
                  <div className="lg:col-span-6 space-y-5">
                    <h2 className="font-heading text-3xl font-medium leading-tight text-[#171a1b] sm:text-4xl">
                      Get the context you need to give{" "}
                      <span className="camper-underline">data-informed</span>{" "}
                      monthly feedback
                    </h2>
                    <p className="text-base leading-relaxed text-[#524F4C]">
                      Review all 20 team members in one place, filter pending vs.
                      completed check-ins, reference last month&apos;s feedback, and
                      save updates directly to the database.
                    </p>
                    <button
                      type="button"
                      onClick={() => enterAs(manager)}
                      className="inline-flex items-center gap-2 rounded-full bg-[#171a1b] px-6 py-3 text-sm font-medium text-white transition hover:bg-neutral-800 cursor-pointer"
                    >
                      Launch Manager Console <IconArrowRight className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="lg:col-span-6">
                    <div className="rounded-3xl bg-white p-6 shadow-sm border border-neutral-200 space-y-4">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#524F4C]">
                        <span>December 2026 Check-ins</span>
                        <span className="text-emerald-700">8 / 20 Reviewed</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                        <div className="h-full w-2/5 rounded-full bg-emerald-700" />
                      </div>
                      <div className="grid grid-cols-3 gap-3 pt-1">
                        {[
                          { label: "Output Quality", score: "5 / 5" },
                          { label: "Attendance", score: "4 / 5" },
                          { label: "Teamwork", score: "5 / 5" },
                        ].map((m) => (
                          <div
                            key={m.label}
                            className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3 text-center"
                          >
                            <div className="text-[11px] text-[#524F4C]">{m.label}</div>
                            <div className="mt-1 text-base font-bold text-[#171a1b]">
                              {m.score}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activePersona === "employees" && (
                <div className="grid items-center gap-10 lg:grid-cols-12">
                  <div className="lg:col-span-6 space-y-5">
                    <h2 className="font-heading text-3xl font-medium leading-tight text-[#171a1b] sm:text-4xl">
                      Turn every monthly review into a{" "}
                      <span className="camper-underline">visible growth story</span>
                    </h2>
                    <p className="text-base leading-relaxed text-[#524F4C]">
                      Employees can track month-over-month deltas, inspect their
                      three dimensions visually, and read manager notes in a
                      calm chronological timeline.
                    </p>
                    <button
                      type="button"
                      onClick={() => enterAs(employees[0])}
                      className="inline-flex items-center gap-2 rounded-full bg-[#171a1b] px-6 py-3 text-sm font-medium text-white transition hover:bg-neutral-800 cursor-pointer"
                    >
                      Open Sample Timeline <IconArrowRight className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="lg:col-span-6">
                    <div className="rounded-3xl bg-white p-6 shadow-sm border border-neutral-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-heading text-lg font-medium text-[#171a1b]">
                          November 2026
                        </span>
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                          Overall: 5.00 / 5
                        </span>
                      </div>
                      <p className="text-sm text-[#524F4C] leading-relaxed">
                        &ldquo;Owned the checkout performance refactor end-to-end
                        and cut page load latency by 35%.&rdquo;
                      </p>
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#264E82] pt-1">
                        <IconTrophy className="h-4 w-4" />
                        <span>+0.67 improvement vs October</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activePersona === "ai" && (
                <div className="grid items-center gap-10 lg:grid-cols-12">
                  <div className="lg:col-span-6 space-y-5">
                    <h2 className="font-heading text-3xl font-medium leading-tight text-[#171a1b] sm:text-4xl">
                      Science-inspired AI coaching that{" "}
                      <span className="camper-underline">sharpens feedback</span>
                    </h2>
                    <p className="text-base leading-relaxed text-[#524F4C]">
                      Before submitting, managers can audit score-to-comment
                      alignment and get an SBI rewrite. Employees get a
                      longitudinal Growth Digest summarizing trends across months.
                    </p>
                  </div>

                  <div className="lg:col-span-6">
                    <div className="rounded-3xl bg-white p-6 shadow-sm border border-neutral-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#264E82]">
                          <IconSparkle className="h-3.5 w-3.5" />
                          AI Feedback Coach
                        </span>
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                          Minor Alignment Gap
                        </span>
                      </div>
                      <p className="text-xs text-[#524F4C] leading-relaxed">
                        Attendance is scored 2/5, yet the draft comment only
                        discusses sprint velocity. Mention standup punctuality.
                      </p>
                      <div className="rounded-2xl bg-neutral-50 p-3.5 border border-neutral-200 text-xs text-[#171a1b]">
                        <strong>Suggested Rewrite:</strong> &ldquo;Strong code
                        craft this sprint, though missing three morning standups
                        slowed handoffs. Let&apos;s align on async check-in timing.&rdquo;
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activePersona === "leadership" && (
                <div className="grid items-center gap-10 lg:grid-cols-12">
                  <div className="lg:col-span-6 space-y-5">
                    <h2 className="font-heading text-3xl font-medium leading-tight text-[#171a1b] sm:text-4xl">
                      Clean relational persistence with{" "}
                      <span className="camper-underline">zero duplicate rows</span>
                    </h2>
                    <p className="text-base leading-relaxed text-[#524F4C]">
                      Built on PostgreSQL with strict 1–5 score check
                      constraints, a generated overall_score column, and a
                      unique constraint per employee per month.
                    </p>
                  </div>

                  <div className="lg:col-span-6">
                    <div className="rounded-3xl bg-white p-6 shadow-sm border border-neutral-200 space-y-2.5 text-xs">
                      <div className="flex items-center gap-2 font-semibold text-[#171a1b]">
                        <IconDatabase className="h-4 w-4 text-emerald-700" />
                        <span>public.reviews schema highlights</span>
                      </div>
                      <ul className="space-y-1.5 text-[#524F4C]">
                        <li className="flex items-center gap-2">
                          <IconCheckCircle className="h-3.5 w-3.5 text-emerald-700" />
                          One row per monthly check-in (employee_id, review_month)
                        </li>
                        <li className="flex items-center gap-2">
                          <IconCheckCircle className="h-3.5 w-3.5 text-emerald-700" />
                          Server-side AI routes keep Groq / Gemini keys private
                        </li>
                        <li className="flex items-center gap-2">
                          <IconCheckCircle className="h-3.5 w-3.5 text-emerald-700" />
                          Ready for role-based auth &amp; strict RLS in production
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 4. FAQs Section */}
        <section id="faqs" className="bg-white pb-16 lg:pb-24">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-10">
              <h2 className="font-heading text-3xl font-medium text-[#171a1b] sm:text-4xl">
                Frequently asked questions
              </h2>
              <p className="mt-2 text-sm text-[#524F4C]">
                Everything about how Crystal People (Lite) works end-to-end.
              </p>
            </div>

            <div className="divide-y divide-neutral-200 border-y border-neutral-200">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 py-5 text-left cursor-pointer"
                    >
                      <span className="text-base font-semibold text-[#171a1b]">
                        {item.q}
                      </span>
                      <IconCaretDown
                        className={`h-4 w-4 shrink-0 text-[#524F4C] transition-transform ${
                          isOpen ? "rotate-180 text-[#171a1b]" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="pb-5 text-sm leading-relaxed text-[#524F4C]">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. Bottom Clean White CTA Banner */}
        <section className="border-t border-neutral-200 bg-white py-16 lg:py-20">
          <div className="mx-auto max-w-3xl px-5 text-center sm:px-8 space-y-6">
            <h2 className="font-heading text-3xl font-medium text-[#171a1b] sm:text-4xl">
              Create a better world of monthly feedback
            </h2>
            <p className="text-base text-[#524F4C]">
              Explore the Manager Console or inspect an Employee Timeline with
              seeded multi-month check-ins.
            </p>
            <div className="flex flex-col justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => enterAs(manager)}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#171a1b] px-7 py-3.5 text-sm font-medium text-white transition hover:bg-neutral-800 cursor-pointer"
              >
                <span>Open Manager Dashboard</span>
                <IconArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => enterAs(employees[0])}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-[#171a1b] bg-white px-7 py-3.5 text-sm font-medium text-[#171a1b] transition hover:bg-neutral-100 cursor-pointer"
              >
                <span>Open Employee Timeline</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      <Footer
        onEnterManager={() => enterAs(manager)}
        onEnterEmployee={() => enterAs(employees[0])}
        onOpenRoster={() => setRosterOpen(true)}
      />
    </div>
  );
}
