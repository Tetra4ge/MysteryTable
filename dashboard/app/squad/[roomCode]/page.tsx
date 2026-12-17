"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Lock, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";

export default function SquadRoomStubPage() {
  const params = useParams<{ roomCode: string }>();
  const roomCode = params?.roomCode ?? "MYST-ROOM";
  const { user, studentProfile } = useAuth();

  return (
    <div className="space-y-6" data-testid="squad-room-page">
      <Link
        href="/lobby"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-zinc-200"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Lobby
      </Link>

      <div className="rounded-2xl border border-[#232938] bg-[#141821] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FC8019]/30 bg-[#FC8019]/10 px-3 py-1 text-xs font-semibold text-[#FC8019]">
              <Lock className="h-3.5 w-3.5" />
              Protected Squad Route
            </span>
            <h1 className="mt-2 font-mono text-2xl font-bold text-zinc-50">
              Room {roomCode}
            </h1>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            {studentProfile?.display_name ?? user?.email ?? "Verified Student"}
          </span>
        </div>

        <p className="text-sm text-zinc-400">
          Deep-link authentication succeeded. Real-time squad roster, dietary split, and Swiggy Dineout/Scenes mystery matching will live here in Phases 2–4.
        </p>
      </div>
    </div>
  );
}
