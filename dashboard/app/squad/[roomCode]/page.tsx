"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertCircle, ArrowLeft, Flame, Leaf, Users } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { SquadLobby } from "@/components/lobby/SquadLobby";
import { LoadingPulse } from "@/components/ui/LoadingPulse";
import { useSquadRealtime } from "@/hooks/useSquadRealtime";
import type { DietaryPref } from "@/types/squad";

function SquadRoomSkeleton() {
  return (
    <div className="space-y-4">
      <LoadingPulse className="h-28 w-full rounded-2xl" />
      <LoadingPulse className="h-64 w-full rounded-2xl" />
    </div>
  );
}

function SquadRoomContent() {
  const params = useParams<{ roomCode: string }>();
  const roomCode = (params?.roomCode ?? "").toUpperCase();
  const { studentProfile, loading: authLoading } = useAuth();

  const {
    room,
    mysteryMatch,
    vibeCounts,
    loading: roomLoading,
    needsJoin,
    error,
    mutating,
    matchLoading,
    matchError,
    matchSuggestions,
    joinCurrentRoom,
    updateDietaryPref,
    updateVibeVote,
    triggerMatch,
  } = useSquadRealtime(roomCode, studentProfile);

  const [joinDietary, setJoinDietary] = useState<DietaryPref>("VEG");

  if (authLoading || roomLoading) {
    return <SquadRoomSkeleton />;
  }

  return (
    <div className="space-y-5" data-testid="squad-room-page">
      <Link
        href="/lobby"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-zinc-200"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Lobby
      </Link>

      {error && (
        <div
          role="alert"
          data-testid="squad-room-error"
          className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {needsJoin ? (
        <div
          data-testid="join-invite-card"
          className="mx-auto max-w-md rounded-2xl border border-[#232938] bg-[#141821] p-6 text-center space-y-5"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FC8019]/15 text-[#FC8019]">
            <Users className="h-6 w-6" />
          </div>

          <div className="space-y-1">
            <h1 className="text-xl font-bold text-zinc-50">
              Join Squad Room{" "}
              <span className="font-mono text-[#FC8019]">{roomCode}</span>
            </h1>
            <p className="text-xs text-zinc-400">
              Pick your dietary preference to join your friends&apos; live MysteryTable lobby.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              data-testid="invite-dietary-veg"
              onClick={() => setJoinDietary("VEG")}
              className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold transition ${
                joinDietary === "VEG"
                  ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                  : "border-[#232938] bg-[#0B0D12] text-zinc-300"
              }`}
            >
              <Leaf className="h-4 w-4 text-emerald-400" />
              Pure Veg
            </button>

            <button
              type="button"
              data-testid="invite-dietary-nonveg"
              onClick={() => setJoinDietary("NON_VEG")}
              className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold transition ${
                joinDietary === "NON_VEG"
                  ? "border-[#FC8019] bg-[#FC8019]/15 text-[#FC8019]"
                  : "border-[#232938] bg-[#0B0D12] text-zinc-300"
              }`}
            >
              <Flame className="h-4 w-4 text-[#FC8019]" />
              Non-Veg
            </button>
          </div>

          <button
            type="button"
            data-testid="join-squad-confirm"
            disabled={mutating}
            onClick={() => void joinCurrentRoom(joinDietary)}
            className="w-full cursor-pointer rounded-xl bg-[#FC8019] px-4 py-3 text-sm font-bold text-zinc-950 transition hover:bg-[#ff9138] disabled:opacity-60"
          >
            {mutating ? "Joining Room..." : "Join Squad Room"}
          </button>
        </div>
      ) : room && studentProfile ? (
        <SquadLobby
          room={room}
          vibeCounts={vibeCounts}
          currentUserId={studentProfile.id}
          onChangeDietary={(pref) => void updateDietaryPref(pref)}
          onChangeVibe={(vibe) => void updateVibeVote(vibe)}
          onTriggerMatch={() => void triggerMatch()}
          matching={matchLoading}
          matchError={matchError}
          matchSuggestions={matchSuggestions}
          mysteryMatch={mysteryMatch}
        />
      ) : null}
    </div>
  );
}

export default function SquadRoomPage() {
  return (
    <Suspense fallback={<SquadRoomSkeleton />}>
      <SquadRoomContent />
    </Suspense>
  );
}
