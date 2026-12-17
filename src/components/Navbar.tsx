"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CrystalLogoIcon,
  IconSearch,
  IconShieldCheck,
  IconSignOut,
  IconUserCircle,
} from "@/components/Icons";
import { Employee } from "@/lib/types";
import { clearStoredUser, getInitials } from "@/lib/auth";

interface NavbarProps {
  user: Employee | null;
  onOpenRoster?: () => void;
  onEnterManager?: () => void;
}

export function Navbar({ user, onOpenRoster, onEnterManager }: NavbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const isHome = pathname === "/";

  const handleLogout = () => {
    clearStoredUser();
    router.push("/");
  };

  return (
    <header
      className={`sticky top-0 z-40 bg-white/95 backdrop-blur-md ${
        isHome ? "" : "border-b border-neutral-200"
      }`}
    >
      <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-[#171a1b]"
        >
          <CrystalLogoIcon className="h-6 w-6 text-[#171a1b]" />
          <span className="text-[19px] font-bold tracking-tight text-[#171a1b]">
            Crystal People
          </span>
        </Link>

        {isHome && !user && (
          <nav className="hidden md:flex items-center gap-1 text-[15px] font-medium text-[#171a1b]">
            <a
              href="#platform"
              className="rounded-md px-3.5 py-2 transition-colors hover:bg-neutral-100"
            >
              Platform
            </a>
            <a
              href="#highlights"
              className="rounded-md px-3.5 py-2 transition-colors hover:bg-neutral-100"
            >
              Highlights
            </a>
            <a
              href="#personas"
              className="rounded-md px-3.5 py-2 transition-colors hover:bg-neutral-100"
            >
              Solutions
            </a>
            <a
              href="#faqs"
              className="rounded-md px-3.5 py-2 transition-colors hover:bg-neutral-100"
            >
              FAQs
            </a>
          </nav>
        )}

        <div className="flex items-center gap-3 sm:gap-4">
          {user ? (
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-100 text-xs font-bold text-[#171a1b]">
                  {getInitials(user.name)}
                </div>
                <div className="hidden md:block leading-tight">
                  <div className="text-xs font-semibold text-[#171a1b]">
                    {user.name}
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-[#524F4C]">
                    {user.role === "manager" ? (
                      <>
                        <IconShieldCheck className="h-3 w-3 text-emerald-700" />
                        <span>Manager</span>
                      </>
                    ) : (
                      <>
                        <IconUserCircle className="h-3 w-3 text-[#355C8C]" />
                        <span>{user.department}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <button
                onClick={handleLogout}
                type="button"
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#171a1b] px-4 text-xs font-medium text-white transition hover:bg-neutral-800 cursor-pointer"
              >
                <IconSignOut className="h-3.5 w-3.5" />
                <span>Switch User</span>
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={onOpenRoster}
                aria-label="Search team members"
                className="rounded-md p-2 text-[#171a1b] transition hover:bg-neutral-100 cursor-pointer"
              >
                <IconSearch className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                onClick={onOpenRoster}
                className="hidden sm:inline-block rounded-md px-3 py-1.5 text-[15px] font-medium text-[#171a1b] transition hover:bg-neutral-100 cursor-pointer"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={onEnterManager}
                className="rounded-full bg-[#171a1b] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-neutral-800 cursor-pointer"
              >
                Open Console
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
