"use client";

import { useState, type ReactNode } from "react";
import { AlertCircle, Check, Copy } from "lucide-react";
import { MemberList } from "@/components/lobby/MemberList";
import { formatRoomStatusLabel } from "@/components/lobby/SquadFlowStepper";
import { VoteControls } from "@/components/lobby/VoteControls";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { getCampusHub, loadCustomHubs } from "@/lib/campus";
import type {
  DietaryPref,
  MysteryClues,
  SquadRoomView,
  VibeTag,
} from "@/types/squad";
import type { MatchRetryOptions } from "@/lib/apiClient";

interface SquadLobbyProps {
  room: SquadRoomView;
  vibeCounts: Record<VibeTag, number>;
  currentUserId: string;
  onChangeDietary: (pref: DietaryPref) => void;
  onChangeVibe: (vibe: VibeTag) => void;
  onTriggerMatch?: (options?: MatchRetryOptions) => void;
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
  const campus = getCampusHub(room.campus_id, loadCustomHubs());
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
      <div className="rounded-[4px] border border-white/[0.09] bg-[#101013] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-2xl font-semibold tracking-wide text-[#F3F1EC]">
                {room.room_code}
              </span>
              <StatusBadge variant={isLobbyOpen ? "healthy" : "neutral"}>
                {formatRoomStatusLabel(room.status)}
              </StatusBadge>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-[#8F8B84]">
              <span>{campus.name}</span>
              <span className="text-[#5A5752]">·</span>
              <span className="tabular-nums">{slotDisplay}</span>
              <span className="text-[#5A5752]">·</span>
              <span className="font-medium text-[#F3F1EC] tabular-nums">
                ₹{room.budget_tier_inr} / head (All-Inclusive)
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void copyToClipboard(room.room_code, "code")}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] px-3 py-2 text-xs font-medium text-[#D6D2CA] transition hover:border-white/[0.28]"
            >
              {copiedType === "code" ? (
                <Check className="h-3.5 w-3.5 text-[#E86A28]" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#8F8B84]" />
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
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-white/[0.16] bg-[#F3F1EC] px-3 py-2 text-xs font-semibold text-[#0A0A0C] transition hover:bg-[#E86A28]"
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
          className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4 text-xs font-medium"
        >
          <div className="flex items-center gap-3 text-[#D6D2CA] tabular-nums">
            <span>{room.veg_count} Veg</span>
            <span className="text-[#5A5752]">·</span>
            <span>{room.non_veg_count} Non-Veg</span>
            <span className="text-[#5A5752]">·</span>
            <span>
              {room.members.length} / {room.squad_size} Joined
            </span>
          </div>

          <div className="text-[#8F8B84]">
            Leading Vibe: <span className="text-[#F3F1EC]">{room.leading_vibe}</span>
          </div>
        </div>
      </div>

      {/* Roster & Live Voting Grid */}
      <div className="@container">
      <div className="grid gap-6 @xl:grid-cols-5">
        <div className="space-y-4 rounded-[4px] border border-white/[0.09] bg-[#101013] p-5 @xl:col-span-3">
          <h2 className="font-display text-2xl font-medium text-[#F3F1EC]">
            Live Squad Roster
          </h2>
          <MemberList
            members={room.members}
            hostId={room.host_id}
            squadSize={room.squad_size}
            currentUserId={currentUserId}
            showPaymentStatus={room.status !== "LOBBY_OPEN"}
            budgetTierInr={room.budget_tier_inr}
          />
        </div>

        <div className="space-y-4 rounded-[4px] border border-white/[0.09] bg-[#101013] p-5 @xl:col-span-2">
          <h2 className="font-display text-2xl font-medium text-[#F3F1EC]">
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
      </div>

      {/* Host Action Footer / Mystery Match Clues */}
      {mysteryMatch ? (
        <div
          data-testid="mystery-clues-card"
          className="divide-y divide-white/[0.08] rounded-[4px] border border-white/[0.12] bg-[#101013]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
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

            <span className="font-mono text-[11px] tracking-wider text-[#8F8B84]">
              {mysteryMatch.mystery_token}
            </span>
          </div>

          <div className="space-y-3 px-6 py-5">
            <h3 className="font-display text-2xl font-medium text-[#F3F1EC]">
              Mystery Table Matched — Sealed Until T-45 Mins
            </h3>
            <ul className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
              {mysteryMatch.clues.map((clue, idx) => (
                <li
                  key={clue}
                  className="flex items-baseline gap-3.5 py-2.5 text-xs text-[#D6D2CA]"
                >
                  <span className="font-mono text-[10px] text-[#6E6B65]">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span>{clue}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0C0C0F] px-6 py-4 text-xs text-[#8F8B84]">
            <span>
              ~{mysteryMatch.blurred_zone.radius_meters}m Masked Zone · Pin drops at T-45
            </span>

            {matchActionSlot ? (
              matchActionSlot
            ) : (
              <button
                type="button"
                disabled
                data-testid="lock-share-placeholder-btn"
                className="inline-flex items-center rounded-[4px] border border-white/[0.1] bg-[#16161A] px-4 py-2 text-xs font-medium text-[#8F8B84]"
              >
                Lock My Share (₹{room.budget_tier_inr})
              </button>
            )}
          </div>
        </div>
      ) : matchActionSlot || isLobbyOpen ? (
        <div className="space-y-4 rounded-[4px] border border-white/[0.09] bg-[#101013] p-5">
          {matchError && (
            <div
              role="alert"
              data-testid="match-error-banner"
              className="space-y-2 rounded-[4px] border border-rose-400/30 bg-[#171012] p-3.5 text-xs text-rose-200"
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
              {matchSuggestions.length > 0 && isHost && onTriggerMatch && (
                <div className="flex flex-wrap gap-2 pl-6">
                  <button
                    type="button"
                    data-testid="retry-wider-radius-btn"
                    disabled={matching}
                    onClick={() => onTriggerMatch({ radius_km: 6.5 })}
                    className="cursor-pointer rounded-[4px] border border-rose-300/40 px-3 py-1.5 text-[11px] font-semibold text-rose-100 hover:border-rose-200 disabled:opacity-50"
                  >
                    Retry within 6.5 km
                  </button>
                  {room.budget_tier_inr < 299 && (
                    <button
                      type="button"
                      data-testid="retry-upgrade-tier-btn"
                      disabled={matching}
                      onClick={() => onTriggerMatch({ radius_km: 6.5, upgrade_tier_inr: 299 })}
                      className="cursor-pointer rounded-[4px] border border-rose-300/40 px-3 py-1.5 text-[11px] font-semibold text-rose-100 hover:border-rose-200 disabled:opacity-50"
                    >
                      Upgrade to ₹299 and retry
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {matching && (
            <div
              data-testid="mcp-matching-stepper"
              className="space-y-2 rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] p-4"
            >
              <div className="text-[11px] font-semibold tracking-[0.16em] text-[#E86A28] uppercase">
                Curating Swiggy Dineout Match
              </div>
              <ul className="space-y-1.5 text-[11px] text-[#D6D2CA]">
                {MATCH_STEPS.map((stepText) => (
                  <li key={stepText} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#E86A28]" />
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
              <div className="text-xs text-[#8F8B84]">
                {room.members.length < 2
                  ? "At least 2 verified friends are required before matching."
                  : "Squad aligned. Ready to match an afternoon café table."}
              </div>
              <button
                type="button"
                disabled={room.members.length < 2 || matching || !onTriggerMatch}
                onClick={() => onTriggerMatch?.()}
                data-testid="find-mystery-table-btn"
                className="inline-flex cursor-pointer items-center gap-2 rounded-[4px] bg-[#E86A28] px-5 py-2.5 text-xs font-semibold text-[#0A0A0C] transition hover:bg-[#f27a38] disabled:cursor-not-allowed disabled:bg-[#1A1A1E] disabled:text-[#6E6B65]"
              >
                {matching ? "Matching Mystery Table..." : "Find Mystery Table (Live Swiggy MCP)"}
              </button>
            </div>
          ) : (
            <p className="text-center text-xs font-medium text-[#8F8B84]">
              Waiting for host to trigger table curation...
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
