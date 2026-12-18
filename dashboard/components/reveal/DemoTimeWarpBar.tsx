"use client";

import { FastForward, Loader2, Sparkles } from "lucide-react";

interface DemoTimeWarpBarProps {
  visible: boolean;
  warping: boolean;
  onFastForward: () => Promise<void>;
}

export function DemoTimeWarpBar({
  visible,
  warping,
  onFastForward,
}: DemoTimeWarpBarProps) {
  if (!visible || process.env.NEXT_PUBLIC_ENABLE_DEMO_CONTROLS !== "true") {
    return null;
  }

  return (
    <div
      data-testid="demo-time-warp-bar"
      className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#E5C185]/35 bg-[#09080B] px-4 py-3 shadow-lg"
    >
      <div className="flex items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1 rounded-[3px] border border-[#FC8019]/30 bg-[#FC8019]/12 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FC8019]">
          <Sparkles className="h-3 w-3" />
          Simulator Controls
        </span>
        <span className="text-[#A89F94]">
          Jump live countdown to T-45:00 &amp; pair Swiggy Scenes
        </span>
      </div>

      <button
        type="button"
        data-testid="time-warp-btn"
        disabled={warping}
        onClick={() => void onFastForward()}
        className="inline-flex cursor-pointer items-center gap-2 rounded-[4px] bg-[#FC8019] px-4 py-2 text-xs font-semibold text-[#080709] transition hover:bg-[#ff9138] disabled:cursor-not-allowed disabled:opacity-65"
      >
        {warping ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Unveiling Mystery &amp; Pairing Scenes...
          </>
        ) : (
          <>
            <FastForward className="h-3.5 w-3.5" />
            Fast-Forward Clock to T-45:00
          </>
        )}
      </button>
    </div>
  );
}
