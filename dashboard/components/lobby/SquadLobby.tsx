"use client";

import { useState, type ReactNode } from "react";
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  Lock,
  MapPin,
  Radar,
  Sparkles,
  Users,
} from "lucide-react";
import { MemberList } from "@/components/lobby/MemberList";
import { VoteControls } from "@/components/lobby/VoteControls";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { getCampusHub } from "@/lib/campus";
import type {
  DietaryPref,
  MysteryClues,
  SquadRoomView,
  VibeTag,
} from "@/types/squad";

interface SquadLobbyProps {
  room: SquadRoomView;
  vibeCounts: Record<VibeTag, number>;
  currentUserId: string;
  onChangeDietary: (pref: DietaryPref) => void;
  onChangeVibe: (vibe: VibeTag) => void;
  onTriggerMatch?: () => void;
  matching?: boolean;
  matchError?: string | null;
  matchSuggestions?: string[];
  mysteryMatch?: MysteryClues | null;
  matchActionSlot?: ReactNode;
}

const MATCH_STEPS = [
  "Scanning nearby Swiggy Dineout cafes (<= 5 km, >= 4.2★)",
  "Checking weekday afternoon slots (2:30 PM – 6:30 PM) & deals",
  "Synthesizing fixed all-inclusive Veg & Non-Veg combo",
  "Sealing venue identity behind encrypted Mystery Token",
];

export function SquadLobby({
  room,
  vibeCounts,
  currentUserId,
  onChangeDietary,
  onChangeVibe,
  onTriggerMatch,
  matching = false,
  matchError = null,
  matchSuggestions = [],
  mysteryMatch = null,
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

      {/* Host Action Footer / Mystery Match Clues */}
      {mysteryMatch ? (
        <div
          data-testid="mystery-clues-card"
          className="space-y-4 rounded-2xl border border-[#FC8019]/40 bg-gradient-to-br from-[#141821] to-[#1a1512] p-6 shadow-xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge variant="mystery">
                All-Inclusive ₹{room.budget_tier_inr}/head
              </StatusBadge>
              {mysteryMatch.estimated_retail_value_inr ? (
                <StatusBadge variant="healthy">
                  ₹{mysteryMatch.estimated_retail_value_inr} value for ₹{room.budget_tier_inr}
                </StatusBadge>
              ) : null}
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#232938] bg-[#0B0D12] px-2.5 py-1 font-mono text-[11px] text-zinc-300">
              <Lock className="h-3 w-3 text-[#FC8019]" />
              {mysteryMatch.mystery_token}
            </span>
          </div>

          <div className="space-y-2">
            <h3 className="text-base font-bold text-zinc-50">
              Mystery Table Matched — Venue Sealed Until T-45 Mins
            </h3>
            <ul className="space-y-2">
              {mysteryMatch.clues.map((clue) => (
                <li
                  key={clue}
                  className="flex items-start gap-2 rounded-xl border border-[#232938] bg-[#0B0D12]/80 px-3.5 py-2.5 text-xs text-zinc-200"
                >
                  <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FC8019]" />
                  <span>{clue}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#232938] pt-4 text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Radar className="h-3.5 w-3.5 text-[#FC8019]" />
              ~{mysteryMatch.blurred_zone.radius_meters}m Mystery Radius • Pin drops at T-45
            </span>

            {matchActionSlot ? (
              matchActionSlot
            ) : (
              <button
                type="button"
                disabled
                data-testid="lock-share-placeholder-btn"
                className="inline-flex items-center gap-2 rounded-xl bg-[#FC8019]/25 px-4 py-2 text-xs font-bold text-[#FC8019] opacity-85"
              >
                Lock My Share (₹{room.budget_tier_inr})
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4 rounded-2xl border border-[#232938] bg-[#141821] p-5">
          {matchError && (
            <div
              role="alert"
              data-testid="match-error-banner"
              className="space-y-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{matchError}</span>
              </div>
              {matchSuggestions.length > 0 && (
                <ul className="ml-6 list-disc space-y-1 text-[11px] text-rose-200/90">
                  {matchSuggestions.map((tip) => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {matching && (
            <div
              data-testid="mcp-matching-stepper"
              className="space-y-2 rounded-xl border border-[#FC8019]/30 bg-[#0B0D12] p-4"
            >
              <div className="text-xs font-bold text-[#FC8019]">
                Running Autonomous Swiggy Dineout MCP Yield Match...
              </div>
              <ul className="space-y-1.5 text-[11px] text-zinc-300">
                {MATCH_STEPS.map((stepText) => (
                  <li key={stepText} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#FC8019]" />
                    <span>{stepText}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {matchActionSlot ? (
            matchActionSlot
          ) : isHost ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-zinc-400">
                {room.members.length < 2
                  ? "Need at least 2 verified friends in the room before matching."
                  : "Squad aligned! Ready to scan Swiggy Dineout MCP for off-peak yield slots."}
              </div>
              <button
                type="button"
                disabled={room.members.length < 2 || matching || !onTriggerMatch}
                onClick={onTriggerMatch}
                data-testid="find-mystery-table-btn"
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#FC8019] px-5 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-[#ff9138] disabled:cursor-not-allowed disabled:bg-[#FC8019]/30 disabled:text-[#FC8019] disabled:opacity-75"
              >
                <Sparkles className="h-4 w-4" />
                {matching ? "Matching Mystery Table..." : "Find Mystery Table (Live Swiggy MCP)"}
              </button>
            </div>
          ) : (
            <p className="text-center text-xs font-medium text-zinc-400">
              Waiting for host to trigger Swiggy AI Yield Match...
            </p>
          )}
        </div>
      )}
    </div>
  );
}
