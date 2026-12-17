"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { UtensilsCrossed } from "lucide-react";
import { fetchHealth } from "@/lib/apiClient";
import { StatusBadge, type BadgeVariant } from "@/components/ui/StatusBadge";
import type { HealthResponse } from "@/types/squad";

type HealthState =
  | { kind: "loading" }
  | { kind: "ok"; data: HealthResponse }
  | { kind: "degraded"; data: HealthResponse }
  | { kind: "offline"; message: string };

export function Navbar() {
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
    <header className="sticky top-0 z-40 border-b border-[#232938] bg-[#0B0D12]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FC8019] text-zinc-950 shadow-lg shadow-[#FC8019]/20">
            <UtensilsCrossed className="h-5 w-5" />
          </span>
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-bold tracking-tight text-zinc-50 sm:text-base">
              Swiggy MysteryTable
            </span>
            <span className="text-[11px] font-medium text-zinc-400">
              Dineout + Scenes Campus Beta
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

          <Link
            href="/login"
            className="hidden rounded-lg border border-[#232938] bg-[#141821] px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-[#FC8019]/60 hover:text-white sm:inline-flex"
          >
            Campus Login
          </Link>
        </div>
      </div>
    </header>
  );
}
