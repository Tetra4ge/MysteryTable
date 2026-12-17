"use client";

import { useState, type ReactNode } from "react";
import { Check, Clock, Copy, MapPin, Sparkles, Users } from "lucide-react";
import { MemberList } from "@/components/lobby/MemberList";
import { VoteControls } from "@/components/lobby/VoteControls";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { getCampusHub } from "@/lib/campus";
import type { DietaryPref, SquadRoomView, VibeTag } from "@/types/squad";

interface SquadLobbyProps {
  room: SquadRoomView;
  vibeCounts: Record<VibeTag, number>;
  currentUserId: string;
  onChangeDietary: (pref: DietaryPref) => void;
  onChangeVibe: (vibe: VibeTag) => void;
  matchActionSlot?: ReactNode;
}

export function SquadLobby({
  room,
  vibeCounts,
  currentUserId,
  onChangeDietary,
  onChangeVibe,
  matchActionSlot,
}: SquadLobbyProps) {
  const [copiedType, setCopiedType] = useState<"code" | "link" | null>(null);

  const isHost = room.host_id === currentUserId;
  const isLobbyOpen = room.status === "LOBBY_OPEN";
  const campus = getCampusHub(room.campus_id);
  const myMember = room.members.find((m) => m.user_id === currentUserId);
  const slotDisplay = new Date(room.slot_time).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  async function copyToClipboard(text: string, kind: "code" | "link") {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  }

  return (
    <div className="space-y-6" data-testid="squad-lobby">
      {/* Room Header Card */}
      <div className="rounded-2xl border border-[#232938] bg-[#141821] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-2xl font-extrabold tracking-wide text-zinc-50">
                {room.room_code}
              </span>
              <StatusBadge variant={isLobbyOpen ? "healthy" : "neutral"}>
                {room.status}
              </StatusBadge>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[#FC8019]" />
                {campus.name}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-[#FC8019]" />
                {slotDisplay}
              </span>
              <span className="font-semibold text-zinc-200">
                ₹{room.budget_tier_inr} / head (All-Inclusive)
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void copyToClipboard(room.room_code, "code")}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#232938] bg-[#0B0D12] px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-[#FC8019]/60"
            >
              {copiedType === "code" ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-zinc-400" />
              )}
              {copiedType === "code" ? "Copied Code" : `Copy Code: ${room.room_code}`}
            </button>

            <button
              type="button"
              onClick={() =>
                void copyToClipboard(
                  `${window.location.origin}/squad/${room.room_code}`,
                  "link"
                )
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#FC8019]/15 px-3 py-2 text-xs font-bold text-[#FC8019] transition hover:bg-[#FC8019] hover:text-zinc-950"
            >
              {copiedType === "link" ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedType === "link" ? "Link Copied!" : "Copy Invite Link"}
            </button>
          </div>
        </div>

        {/* Live Dietary & Seat Tally Bar */}
        <div
          data-testid="dietary-tally"
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#232938] bg-[#0B0D12] px-4 py-3 text-xs font-semibold"
        >
          <div className="flex items-center gap-3 text-zinc-200">
            <span className="text-emerald-300">{room.veg_count} Veg</span>
            <span className="text-zinc-600">•</span>
            <span className="text-[#FC8019]">{room.non_veg_count} Non-Veg</span>
            <span className="text-zinc-600">•</span>
            <span className="inline-flex items-center gap-1 text-zinc-300">
              <Users className="h-3.5 w-3.5 text-zinc-400" />
              {room.members.length} / {room.squad_size} Joined
            </span>
          </div>

          <div className="text-zinc-400">
            Leading Vibe: <span className="text-zinc-100">{room.leading_vibe}</span>
          </div>
        </div>
      </div>

      {/* Roster & Live Voting Grid */}
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-3 rounded-2xl border border-[#232938] bg-[#141821] p-5 lg:col-span-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
            Live Squad Roster
          </h2>
          <MemberList
            members={room.members}
            hostId={room.host_id}
            squadSize={room.squad_size}
            currentUserId={currentUserId}
          />
        </div>

        <div className="space-y-3 rounded-2xl border border-[#232938] bg-[#141821] p-5 lg:col-span-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
            Your Preferences
          </h2>
          <VoteControls
            myDietary={myMember?.dietary_pref ?? "VEG"}
            myVibeVote={myMember?.vibe_vote ?? null}
            leadingVibe={room.leading_vibe}
            vibeCounts={vibeCounts}
            disabled={!isLobbyOpen}
            onChangeDietary={onChangeDietary}
            onChangeVibe={onChangeVibe}
          />
        </div>
      </div>

      {/* Host Action Footer */}
      <div className="rounded-2xl border border-[#232938] bg-[#141821] p-5">
        {matchActionSlot ? (
          matchActionSlot
        ) : isHost ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs text-zinc-400">
              {room.members.length < 2
                ? "Need at least 2 verified friends in the room before matching."
                : "Squad aligned! Ready to query Swiggy Dineout & Scenes MCP in Phase 4."}
            </div>
            <button
              type="button"
              disabled
              data-testid="find-mystery-table-btn"
              className="inline-flex items-center gap-2 rounded-xl bg-[#FC8019]/30 px-5 py-2.5 text-xs font-bold text-[#FC8019] opacity-80"
            >
              <Sparkles className="h-4 w-4" />
              Find Mystery Table (Phase 4)
            </button>
          </div>
        ) : (
          <p className="text-center text-xs font-medium text-zinc-400">
            Waiting for host to trigger Swiggy AI Yield Match...
          </p>
        )}
      </div>
    </div>
  );
}
