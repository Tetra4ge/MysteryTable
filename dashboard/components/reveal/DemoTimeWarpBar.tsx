"use client";

import { FastForward, Loader2 } from "lucide-react";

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
      className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-white/[0.1] bg-[#0D0D10] px-4 py-3"
    >
      <div className="flex items-center gap-3 text-xs">
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E86A28]">
          Simulator
        </span>
        <span className="text-[#5A5752]">·</span>
        <span className="text-[#8F8B84]">
          Jump live countdown to T-45:00 &amp; pair Swiggy Scenes
        </span>
      </div>

      <button
        type="button"
        data-testid="time-warp-btn"
        disabled={warping}
        onClick={() => void onFastForward()}
        className="inline-flex cursor-pointer items-center gap-2 rounded-[4px] bg-[#F3F1EC] px-4 py-2 text-xs font-semibold text-[#0A0A0C] transition hover:bg-[#E86A28] disabled:cursor-not-allowed disabled:opacity-65"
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
