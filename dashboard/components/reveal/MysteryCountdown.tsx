"use client";

import type { ReactNode } from "react";
import { Clock, Lock, Radar, Sparkles } from "lucide-react";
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
}: MysteryCountdownProps) {
  const slotTimeFormatted = new Date(slotTime).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <div
      data-testid="mystery-countdown-card"
      className="space-y-5 rounded-[6px] border border-[#E5C185]/35 bg-[#110F14] p-6 shadow-xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-emerald-500/30 bg-emerald-500/12 px-3 py-1 text-xs font-bold text-emerald-300">
          <Lock className="h-3.5 w-3.5" />
          Prepaid ₹{budgetTierInr} All-Inclusive • {paxCount} Friends Locked
        </span>

        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FC8019]">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#FC8019]" />
          Time Until Unveil
        </span>
      </div>

      <div className="space-y-2 rounded-[5px] border border-white/[0.08] bg-[#09080B] p-5 text-center">
        <div className="flex items-center justify-center gap-2 text-xs font-medium text-[#A89F94]">
          <Clock className="h-3.5 w-3.5 text-[#FC8019]" />
          <span>Venue unveils 45 mins before your {slotTimeFormatted} slot</span>
        </div>

        <div
          data-testid="countdown-timer"
          className={`font-mono text-4xl font-extrabold tracking-widest tabular-nums sm:text-5xl ${
            isWarping ? "text-[#FC8019] animate-pulse" : "text-[#F5EFE6]"
          }`}
        >
          {formattedCountdown}
        </div>

        <p className="text-[11px] text-[#6E665E]">
          Token: <span className="font-mono text-[#A89F94]">{mysteryMatch.mystery_token}</span>
        </p>
      </div>

      <div className="space-y-2.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A89F94]">
          Sealed Mystery Clues
        </p>
        <ul className="space-y-2">
          {mysteryMatch.clues.map((clue) => (
            <li
              key={clue}
              className="flex items-start gap-2 rounded-[4px] border border-white/[0.08] bg-[#09080B] px-3.5 py-2.5 text-xs text-[#D7CFC5]"
            >
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5C185]" />
              <span>{clue}</span>
            </li>
          ))}
        </ul>
      </div>

      {mapSlot ? (
        mapSlot
      ) : (
        <div className="flex items-center justify-between rounded-[4px] border border-dashed border-white/[0.1] bg-[#09080B]/70 px-4 py-3 text-xs text-[#A89F94]">
          <span className="inline-flex items-center gap-2">
            <Radar className="h-4 w-4 text-[#E5C185]" />
            Blurred {mysteryMatch.blurred_zone.radius_meters}m Mystery Zone (Pin drops at T-45)
          </span>
          <span className="font-mono text-[11px] text-[#6E665E]">
            {mysteryMatch.blurred_zone.anchor_lat.toFixed(4)},{" "}
            {mysteryMatch.blurred_zone.anchor_lng.toFixed(4)}
          </span>
        </div>
      )}

      {rerollSlot && <div>{rerollSlot}</div>}
    </div>
  );
}
