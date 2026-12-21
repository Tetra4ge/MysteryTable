"use client";

import Link from "next/link";
import { KeyRound, LogOut } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { getCampusHub, loadCustomHubs } from "@/lib/campus";

export function Navbar() {
  const { user, studentProfile, loading: authLoading, signOut } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#0A0A0C]/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="group flex items-baseline gap-3">
          <span className="font-display text-base font-medium whitespace-nowrap tracking-[-0.02em] text-[#F3F1EC] transition-colors group-hover:text-white sm:text-2xl">
            Swiggy MysteryTable
          </span>
          <span className="hidden text-[10px] font-medium uppercase tracking-[0.22em] text-[#7A7670] sm:inline">
            Campus Table Concierge
          </span>
        </Link>

        <div className="flex items-center gap-2.5">
          {!authLoading && (user || studentProfile) ? (
            <div className="flex items-center gap-2">
              <Link
                href="/lobby"
                data-testid="verified-student-pill"
                className="inline-flex h-8 items-center gap-2 rounded-[4px] border border-white/[0.1] bg-[#141417] px-3 text-xs font-medium text-[#F3F1EC] transition hover:border-white/[0.22]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#E86A28]" />
                <span className="max-w-[96px] truncate sm:max-w-[140px]">
                  {studentProfile?.display_name ??
                    user?.email?.split("@")[0] ??
                    "Verified Student"}
                </span>
                <span className="hidden text-[#5A5752] md:inline">·</span>
                <span className="hidden text-[11px] text-[#8F8B84] md:inline">
                  {getCampusHub(studentProfile?.campus_id, loadCustomHubs()).name.split("/")[0].trim()}
                </span>
                <span className="hidden border-l border-white/[0.08] pl-2 text-[10px] font-medium text-[#D6D2CA] tabular-nums sm:inline">
                  {studentProfile?.monthly_rerolls_remaining ?? 1} Re-Roll
                </span>
              </Link>

              <Link
                href="/auth/set-password"
                data-testid="set-password-nav-link"
                title="Set or update your password"
                className="inline-flex h-8 cursor-pointer items-center justify-center rounded-[4px] border border-white/[0.09] bg-transparent px-2.5 text-[#8F8B84] transition hover:border-white/[0.2] hover:text-[#F3F1EC]"
              >
                <KeyRound className="h-3.5 w-3.5" />
              </Link>

              <button
                type="button"
                data-testid="sign-out-btn"
                onClick={() => void signOut()}
                title="Sign out of MysteryTable"
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[4px] border border-white/[0.09] bg-transparent px-3 text-xs font-medium text-[#8F8B84] transition hover:border-white/[0.2] hover:text-[#F3F1EC]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              data-testid="campus-login-link"
              className="inline-flex h-8 items-center rounded-[4px] border border-white/[0.12] bg-[#141417] px-3.5 text-xs font-medium text-[#F3F1EC] transition hover:border-white/[0.28]"
            >
              Campus Login
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
