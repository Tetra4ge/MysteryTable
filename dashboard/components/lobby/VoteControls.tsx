"use client";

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
    <div className="space-y-5 border-t border-white/[0.07] pt-4">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8F8B84]">
            My Dietary Preference
          </span>
          {disabled && (
            <span className="text-[11px] font-medium text-[#8F8B84]">
              Locked
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            data-testid="dietary-toggle-veg"
            disabled={disabled}
            onClick={() => onChangeDietary("VEG")}
            className={`cursor-pointer rounded-[4px] border py-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              myDietary === "VEG"
                ? "border-[#F3F1EC] bg-[#F3F1EC] text-[#0A0A0C]"
                : "border-white/[0.1] bg-[#0A0A0C] text-[#9E9A93] hover:border-white/[0.25] hover:text-[#F3F1EC]"
            }`}
          >
            Pure Veg
          </button>

          <button
            type="button"
            data-testid="dietary-toggle-nonveg"
            disabled={disabled}
            onClick={() => onChangeDietary("NON_VEG")}
            className={`cursor-pointer rounded-[4px] border py-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              myDietary === "NON_VEG"
                ? "border-[#F3F1EC] bg-[#F3F1EC] text-[#0A0A0C]"
                : "border-white/[0.1] bg-[#0A0A0C] text-[#9E9A93] hover:border-white/[0.25] hover:text-[#F3F1EC]"
            }`}
          >
            Non-Veg
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8F8B84]">
          Vote Squad Atmosphere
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
                className={`flex w-full cursor-pointer items-center justify-between rounded-[4px] border px-3.5 py-2.5 text-left text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                  isSelected
                    ? "border-[#F3F1EC] bg-[#F3F1EC] text-[#0A0A0C]"
                    : "border-white/[0.1] bg-[#0A0A0C] text-[#D6D2CA] hover:border-white/[0.25]"
                }`}
              >
                <span className="tabular-nums">
                  {vibe} ({count})
                </span>

                {isLeading && (
                  <span
                    className={`text-[10px] font-semibold tracking-wider uppercase ${
                      isSelected ? "text-[#0A0A0C]/70" : "text-[#E86A28]"
                    }`}
                  >
                    Leading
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
