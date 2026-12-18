"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { GraduationCap, LogOut, Sparkles, UtensilsCrossed } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { fetchHealth } from "@/lib/apiClient";
import { getCampusHub } from "@/lib/campus";
import { StatusBadge, type BadgeVariant } from "@/components/ui/StatusBadge";
import type { HealthResponse } from "@/types/squad";

type HealthState =
  | { kind: "loading" }
  | { kind: "ok"; data: HealthResponse }
  | { kind: "degraded"; data: HealthResponse }
  | { kind: "offline"; message: string };

export function Navbar() {
  const { user, studentProfile, loading: authLoading, signOut } = useAuth();
  const [health, setHealth] = useState<HealthState>({ kind: "loading" });

  const checkNow = useCallback(async (): Promise<HealthState> => {
    try {
      const data = await fetchHealth();
      if (data.status === "ok" && data.checks.supabase_db.status === "connected") {
        return { kind: "ok", data };
      }
      return { kind: "degraded", data };
    } catch (err) {
      return {
        kind: "offline",
        message: err instanceof Error ? err.message : "Backend offline",
      };
    }
  }, []);

  const refreshHealth = useCallback(async () => {
    setHealth({ kind: "loading" });
    const next = await checkNow();
    setHealth(next);
  }, [checkNow]);

  useEffect(() => {
    let active = true;
    void checkNow().then((next) => {
      if (active) {
        setHealth(next);
      }
    });
    return () => {
      active = false;
    };
  }, [checkNow]);

  let badgeVariant: BadgeVariant = "neutral";
  let badgeText = "Checking API...";
  let pulse = true;

  if (health.kind === "ok") {
    badgeVariant = "healthy";
    const latency = health.data.checks.supabase_db.latency_ms;
    badgeText = typeof latency === "number" ? `Connected (${latency}ms)` : "Connected";
    pulse = false;
  } else if (health.kind === "degraded") {
    badgeVariant = "degraded";
    badgeText = "DB Degraded";
    pulse = false;
  } else if (health.kind === "offline") {
    badgeVariant = "offline";
    badgeText = "API Offline";
    pulse = false;
  }

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#080709]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="group flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5C185]/30 bg-gradient-to-br from-[#FC8019] to-[#D9630B] text-zinc-950 shadow-lg shadow-[#FC8019]/15 transition-transform duration-300 group-hover:scale-105">
            <UtensilsCrossed className="h-4 w-4" />
          </span>
          <div className="flex flex-col leading-tight">
            <span className="font-display text-lg font-semibold tracking-wide text-[#F5EFE6] sm:text-xl">
              Swiggy MysteryTable
            </span>
            <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#A89F94]">
              Dineout × Scenes Supper Club
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void refreshHealth()}
            title="Click to re-check FastAPI & Supabase connectivity"
            className="cursor-pointer rounded-full focus:outline-none focus:ring-2 focus:ring-[#FC8019]/50"
          >
            <StatusBadge
              data-testid="system-health-badge"
              variant={badgeVariant}
              pulse={pulse}
            >
              {badgeText}
            </StatusBadge>
          </button>

          {!authLoading && (user || studentProfile) ? (
            <div className="flex items-center gap-2">
              <Link
                href="/lobby"
                data-testid="verified-student-pill"
                className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:border-emerald-400/60"
              >
                <GraduationCap className="h-3.5 w-3.5 text-emerald-400" />
                <span className="max-w-[120px] truncate">
                  {studentProfile?.display_name ??
                    user?.email?.split("@")[0] ??
                    "Verified Student"}
                </span>
                <span className="hidden text-emerald-400/70 md:inline">•</span>
                <span className="hidden text-[11px] text-zinc-300 md:inline">
                  {getCampusHub(studentProfile?.campus_id).name.split("/")[0].trim()}
                </span>
                <span className="hidden items-center gap-1 rounded-full bg-[#FC8019]/15 px-2 py-0.5 text-[10px] font-bold text-[#FC8019] sm:inline-flex">
                  <Sparkles className="h-2.5 w-2.5" />
                  {studentProfile?.monthly_rerolls_remaining ?? 1} Re-Roll
                </span>
              </Link>

              <button
                type="button"
                data-testid="sign-out-btn"
                onClick={() => void signOut()}
                title="Sign out of MysteryTable"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#232938] bg-[#141821] px-2.5 py-1.5 text-xs font-semibold text-zinc-300 transition hover:border-rose-500/50 hover:text-rose-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              data-testid="campus-login-link"
              className="rounded-lg border border-[#232938] bg-[#141821] px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-[#FC8019]/60 hover:text-white"
            >
              Campus Login
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
