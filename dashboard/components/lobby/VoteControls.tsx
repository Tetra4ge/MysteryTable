"use client";

import { Flame, Leaf, Sparkles } from "lucide-react";
import { VIBE_TAG_OPTIONS } from "@/lib/lobbyHelpers";
import type { DietaryPref, VibeTag } from "@/types/squad";

interface VoteControlsProps {
  myDietary: DietaryPref;
  myVibeVote: VibeTag | null;
  leadingVibe: VibeTag;
  vibeCounts: Record<VibeTag, number>;
  disabled: boolean;
  onChangeDietary: (pref: DietaryPref) => void;
  onChangeVibe: (vibe: VibeTag) => void;
}

function toVibeTestId(vibe: VibeTag): string {
  return `vibe-vote-${vibe
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")}`;
}

export function VoteControls({
  myDietary,
  myVibeVote,
  leadingVibe,
  vibeCounts,
  disabled,
  onChangeDietary,
  onChangeVibe,
}: VoteControlsProps) {
  return (
    <div className="space-y-5 rounded-[5px] border border-white/[0.08] bg-[#09080B] p-5">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A89F94]">
            My Dietary Preference
          </span>
          {disabled && (
            <span className="text-[11px] font-medium text-[#E5C185]">
              Locked during matching
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            data-testid="dietary-toggle-veg"
            disabled={disabled}
            onClick={() => onChangeDietary("VEG")}
            className={`flex cursor-pointer items-center justify-center gap-2 rounded-[4px] border py-2.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-60 ${
              myDietary === "VEG"
                ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                : "border-white/[0.09] bg-[#110F14] text-[#D7CFC5] hover:border-white/[0.2]"
            }`}
          >
            <Leaf className="h-4 w-4 text-emerald-400" />
            Pure Veg
          </button>

          <button
            type="button"
            data-testid="dietary-toggle-nonveg"
            disabled={disabled}
            onClick={() => onChangeDietary("NON_VEG")}
            className={`flex cursor-pointer items-center justify-center gap-2 rounded-[4px] border py-2.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-60 ${
              myDietary === "NON_VEG"
                ? "border-[#FC8019] bg-[#FC8019]/15 text-[#FC8019]"
                : "border-white/[0.09] bg-[#110F14] text-[#D7CFC5] hover:border-white/[0.2]"
            }`}
          >
            <Flame className="h-4 w-4 text-[#FC8019]" />
            Non-Veg
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A89F94]">
          Vote Squad Vibe
        </span>

        <div className="space-y-2">
          {VIBE_TAG_OPTIONS.map((vibe) => {
            const isSelected = myVibeVote === vibe;
            const isLeading = leadingVibe === vibe;
            const count = vibeCounts[vibe] ?? 0;

            return (
              <button
                key={vibe}
                type="button"
                data-testid={toVibeTestId(vibe)}
                disabled={disabled}
                onClick={() => onChangeVibe(vibe)}
                className={`flex w-full cursor-pointer items-center justify-between rounded-[4px] border px-3.5 py-2.5 text-left text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  isSelected
                    ? "border-[#FC8019] bg-[#FC8019]/12 text-[#F5EFE6]"
                    : "border-white/[0.09] bg-[#110F14] text-[#D7CFC5] hover:border-white/[0.2]"
                }`}
              >
                <span className="flex items-center gap-2">
                  <span>
                    {vibe} ({count})
                  </span>
                </span>

                {isLeading && (
                  <span className="inline-flex items-center gap-1 rounded-[3px] border border-[#FC8019]/30 bg-[#FC8019]/15 px-2 py-0.5 text-[10px] font-bold text-[#FC8019]">
                    <Sparkles className="h-2.5 w-2.5" />
                    Leading Vibe
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
