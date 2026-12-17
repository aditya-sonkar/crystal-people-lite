"use client";

import Link from "next/link";
import { CrystalLogoIcon, IconArrowRight } from "@/components/Icons";

interface FooterProps {
  onEnterManager?: () => void;
  onEnterEmployee?: () => void;
  onOpenRoster?: () => void;
}

export function Footer({
  onEnterManager,
  onEnterEmployee,
  onOpenRoster,
}: FooterProps) {
  return (
    <footer className="border-t border-neutral-200 bg-white text-[#171a1b]">
      <div className="mx-auto max-w-[1440px] px-4 pt-10 pb-5 sm:px-6 lg:pt-12 lg:pb-6">
        <div className="grid gap-10 md:grid-cols-12">
          {/* Brand Column */}
          <div className="md:col-span-4 space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <CrystalLogoIcon className="h-6 w-6 text-[#171a1b]" />
              <span className="text-lg font-bold tracking-tight text-[#171a1b]">
                Crystal People
              </span>
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-[#524F4C]">
              Continuous monthly performance check-ins for Crystal Group&apos;s
              20-person team — structured 1–5 scoring, cloud persistence, and
              AI coaching.
            </p>
            {onEnterManager && (
              <button
                type="button"
                onClick={onEnterManager}
                className="inline-flex items-center gap-2 rounded-full bg-[#171a1b] px-5 py-2.5 text-xs font-medium text-white transition hover:bg-neutral-800 cursor-pointer"
              >
                <span>Open Manager Console</span>
                <IconArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Link Columns */}
          <div className="md:col-span-8 grid grid-cols-2 gap-8 sm:grid-cols-3">
            <div>
              <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#524F4C]">
                Platform
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#171a1b]">
                <li>
                  <Link href="/#platform" className="hover:underline underline-offset-4">
                    Overview
                  </Link>
                </li>
                <li>
                  <Link href="/#highlights" className="hover:underline underline-offset-4">
                    Key Highlights
                  </Link>
                </li>
                <li>
                  <Link href="/#personas" className="hover:underline underline-offset-4">
                    Role Workflows
                  </Link>
                </li>
                <li>
                  <Link href="/#faqs" className="hover:underline underline-offset-4">
                    FAQs
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#524F4C]">
                Workspaces
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#171a1b]">
                <li>
                  {onEnterManager ? (
                    <button
                      type="button"
                      onClick={onEnterManager}
                      className="hover:underline underline-offset-4 cursor-pointer text-left"
                    >
                      Manager Dashboard
                    </button>
                  ) : (
                    <Link href="/manager" className="hover:underline underline-offset-4">
                      Manager Dashboard
                    </Link>
                  )}
                </li>
                <li>
                  {onEnterEmployee ? (
                    <button
                      type="button"
                      onClick={onEnterEmployee}
                      className="hover:underline underline-offset-4 cursor-pointer text-left"
                    >
                      Employee Timeline
                    </button>
                  ) : (
                    <Link href="/employee" className="hover:underline underline-offset-4">
                      Employee Timeline
                    </Link>
                  )}
                </li>
                {onOpenRoster && (
                  <li>
                    <button
                      type="button"
                      onClick={onOpenRoster}
                      className="hover:underline underline-offset-4 cursor-pointer text-left"
                    >
                      20-Member Roster
                    </button>
                  </li>
                )}
              </ul>
            </div>

            <div>
              <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#524F4C]">
                Architecture
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#524F4C]">
                <li>Next.js App Router</li>
                <li>PostgreSQL Storage</li>
                <li>AI Feedback Coach</li>
                <li>AI Growth Digest</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-neutral-200 pt-4 text-xs text-[#524F4C] sm:flex-row">
          <p>© 2026 Crystal Group · Crystal People (Lite)</p>
          <p>Built with Next.js, Tailwind CSS, PostgreSQL &amp; AI</p>
        </div>
      </div>
    </footer>
  );
}
