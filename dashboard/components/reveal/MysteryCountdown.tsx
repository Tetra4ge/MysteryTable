"use client";

import type { ReactNode } from "react";
import type { BudgetTierInr, MysteryClues } from "@/types/squad";

interface MysteryCountdownProps {
  budgetTierInr: BudgetTierInr;
  paxCount: number;
  slotTime: string;
  formattedCountdown: string;
  isWarping?: boolean;
  mysteryMatch: MysteryClues;
  mapSlot?: ReactNode;
  rerollSlot?: ReactNode;
  cancelSlot?: ReactNode;
}

export function MysteryCountdown({
  budgetTierInr,
  paxCount,
  slotTime,
  formattedCountdown,
  isWarping = false,
  mysteryMatch,
  mapSlot,
  rerollSlot,
  cancelSlot,
}: MysteryCountdownProps) {
  const slotTimeFormatted = new Date(slotTime).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <div
      data-testid="mystery-countdown-card"
      className="divide-y divide-white/[0.08] rounded-[4px] border border-white/[0.12] bg-[#101013]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <span className="inline-flex items-center gap-2 text-xs font-medium text-[#F3F1EC] tabular-nums">
          <span className="h-1.5 w-1.5 rounded-full bg-[#E86A28]" />
          Prepaid ₹{budgetTierInr} All-Inclusive · {paxCount} Friends Locked
        </span>

        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[0.14em] text-[#8F8B84] uppercase">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#E86A28]" />
          Time Until Unveil
        </span>
      </div>

      <div className="space-y-2 bg-[#0C0C0F] px-6 py-7 text-center">
        <p className="text-xs font-medium text-[#8F8B84]">
          Venue unveils 45 mins before your {slotTimeFormatted} slot
        </p>

        <div
          data-testid="countdown-timer"
          className={`font-mono text-4xl font-semibold tracking-widest tabular-nums sm:text-5xl ${
            isWarping ? "text-[#E86A28] animate-pulse" : "text-[#F3F1EC]"
          }`}
        >
          {formattedCountdown}
        </div>

        <p className="font-mono text-[11px] text-[#6E6B65]">
          {mysteryMatch.mystery_token}
        </p>
      </div>

      <div className="space-y-2.5 px-6 py-5">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8F8B84]">
          Sealed Mystery Clues
        </p>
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

      <div className="space-y-4 px-6 py-5">
        {mapSlot ? (
          mapSlot
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-white/[0.08] bg-[#0A0A0C] px-4 py-3 text-xs text-[#8F8B84]">
            <span>
              Blurred {mysteryMatch.blurred_zone.radius_meters}m Mystery Zone (Pin drops at T-45)
            </span>
            <span className="font-mono text-[11px] text-[#6E6B65] tabular-nums">
              {mysteryMatch.blurred_zone.anchor_lat.toFixed(4)},{" "}
              {mysteryMatch.blurred_zone.anchor_lng.toFixed(4)}
            </span>
          </div>
        )}

        {(rerollSlot || cancelSlot) && (
          <div className="grid gap-3 border-t border-white/[0.08] pt-4 sm:grid-cols-[1fr_auto] sm:items-start">
            {rerollSlot}
            {cancelSlot}
          </div>
        )}
      </div>
    </div>
  );
}
