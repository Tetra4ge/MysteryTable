"use client";

import Link from "next/link";
import { GraduationCap, ShieldCheck, Sparkles, Users } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { getCampusHub } from "@/lib/campus";
import { LoadingPulse } from "@/components/ui/LoadingPulse";

export default function LobbyPage() {
  const { user, studentProfile, loading } = useAuth();
  const campus = getCampusHub(studentProfile?.campus_id);

  if (loading) {
    return (
      <div className="space-y-4">
        <LoadingPulse className="h-24 w-full rounded-2xl" />
        <LoadingPulse className="h-44 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="lobby-page">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#232938] bg-[#141821] p-6">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Verified Campus Session
          </span>
          <h1 className="text-2xl font-bold text-zinc-50">
            Welcome, {studentProfile?.display_name ?? user?.email ?? "Student"}
          </h1>
          <p className="text-sm text-zinc-400">
            Campus Hub: <span className="font-medium text-zinc-200">{campus.name}</span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-[#232938] bg-[#0B0D12] px-4 py-2.5 text-center">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Re-Rolls</div>
            <div className="flex items-center justify-center gap-1 text-lg font-bold text-[#FC8019]">
              <Sparkles className="h-4 w-4" />
              {studentProfile?.monthly_rerolls_remaining ?? 1}
            </div>
          </div>
          <div className="rounded-xl border border-[#232938] bg-[#0B0D12] px-4 py-2.5 text-center">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">DineCash</div>
            <div className="text-lg font-bold text-emerald-400">
              ₹{studentProfile?.dinecash_balance_inr ?? 0}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-dashed border-[#232938] bg-[#141821]/60 p-8 text-center space-y-3">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FC8019]/15 text-[#FC8019]">
          <Users className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-zinc-100">
          Squad Lobby & Room Creation Ready for Phase 2
        </h2>
        <p className="mx-auto max-w-md text-sm text-zinc-400">
          Your campus gate and FastAPI JWT session are verified. In Phase 2, you will create 2–8 student MysteryTable rooms and sync dietary/vibe votes in real time.
        </p>
        <div className="pt-2">
          <Link
            href="/squad/MYST-DEMO"
            className="inline-flex items-center gap-2 rounded-xl border border-[#232938] bg-[#0B0D12] px-4 py-2 text-xs font-semibold text-zinc-200 transition hover:border-[#FC8019]/60"
          >
            <GraduationCap className="h-4 w-4 text-[#FC8019]" />
            Preview Protected Squad Route (/squad/MYST-DEMO)
          </Link>
        </div>
      </div>
    </div>
  );
}
