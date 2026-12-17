"use client";

import { IconWarning } from "@/components/Icons";

export function SetupBanner() {
  return (
    <div className="mb-6 rounded-2xl border border-amber-300/80 bg-white p-4 text-[#171a1b]">
      <div className="flex items-start gap-3">
        <IconWarning className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <div className="text-sm leading-relaxed">
          <p className="font-semibold">Database is not connected yet</p>
          <p className="mt-1 text-[#524F4C]">
            To persist reviews, add{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-[#171a1b]">
              NEXT_PUBLIC_SUPABASE_URL
            </code>{" "}
            and{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-[#171a1b]">
              NEXT_PUBLIC_SUPABASE_ANON_KEY
            </code>{" "}
            to{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-[#171a1b]">
              .env.local
            </code>
            , and run{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-[#171a1b]">
              supabase/schema.sql
            </code>{" "}
            in your PostgreSQL SQL Editor.
          </p>
        </div>
      </div>
    </div>
  );
}
