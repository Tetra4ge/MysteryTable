"use client";

import { Component, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { Box, Lock, Unlock } from "lucide-react";
import type { BoxHoverPart, BoxTier } from "@/components/landing/MysteryBoxScene";

const MysteryBoxScene = dynamic(
  () =>
    import("@/components/landing/MysteryBoxScene").then((mod) => mod.MysteryBoxScene),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center">
        <div className="flex items-center gap-2 text-xs text-[#6E6B65]">
          <Box className="h-4 w-4 animate-pulse text-[#E86A28]" />
          <span>Loading 3D tasting box...</span>
        </div>
      </div>
    ),
  }
);

const PART_LABELS: Record<Exclude<BoxHoverPart, null>, string> = {
  lid: "Click to open or reseal the tasting box",
  crostini: "Artisanal Crostini Board · ₹199 snack plate",
  veg: "Pure Veg Ceramic Bowl · Prepared fresh",
  nonveg: "Non-Veg Tasting Bowl · Shared main",
  drink: "House Cold Brew · Included in pass",
  mocktail: "Amber Botanical Mocktail · ₹399 pairing",
  dessert: "Shared Basque Cheesecake · ₹399 tier",
  coin: "All taxes & service settled · ₹0 due at café",
};

const TIER_META: Record<BoxTier, { name: string; summary: string }> = {
  199: { name: "Chill Byte", summary: "Snack board + cold brew · Lite box" },
  299: { name: "Squad Feast", summary: "Veg + Non-Veg bowls + cold brew" },
  399: { name: "Rooftop Social", summary: "2-course + 2 drinks + cheesecake" },
};

class BoxErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function StaticBoxFallback({ isOpen, tier }: { isOpen: boolean; tier: BoxTier }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-6 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/[0.14]">
        {isOpen ? (
          <Unlock className="h-5 w-5 text-[#E86A28]" />
        ) : (
          <Lock className="h-5 w-5 text-[#E86A28]" />
        )}
      </div>
      <p className="font-display text-2xl text-[#F3F1EC]">
        ₹{tier} · {TIER_META[tier].name}
      </p>
      <p className="text-xs text-[#8F8B84]">{TIER_META[tier].summary}</p>
    </div>
  );
}

export function MysteryBoxShowcase() {
  const [isOpen, setIsOpen] = useState(false);
  const [tier, setTier] = useState<BoxTier>(299);
  const [hoveredPart, setHoveredPart] = useState<BoxHoverPart>(null);
  const [webglLost, setWebglLost] = useState(false);

  return (
    <div
      data-testid="mystery-box-showcase"
      className="mx-auto w-full max-w-[520px]"
    >
      {/* Borderless floating 3D stage directly on hero canvas */}
      <div className="relative h-[390px] w-full select-none sm:h-[430px]">
        {webglLost ? (
          <StaticBoxFallback isOpen={isOpen} tier={tier} />
        ) : (
          <BoxErrorBoundary fallback={<StaticBoxFallback isOpen={isOpen} tier={tier} />}>
            <MysteryBoxScene
              isOpen={isOpen}
              tier={tier}
              onToggleOpen={() => {
                setHoveredPart(null);
                setIsOpen((prev) => !prev);
              }}
              onHoverPart={setHoveredPart}
              onContextLost={() => setWebglLost(true)}
            />
          </BoxErrorBoundary>
        )}

        {hoveredPart && (
          <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-[4px] bg-[#141418]/90 px-3 py-1 text-[11px] font-medium text-[#F3F1EC] backdrop-blur-sm">
            {PART_LABELS[hoveredPart]}
          </div>
        )}
      </div>

      {/* Clean open controls floating beneath — zero outer frame */}
      <div className="mt-1 flex flex-wrap items-center justify-between gap-3 px-2">
        <div className="flex items-center gap-1.5">
          {([199, 299, 399] as const).map((price) => (
            <button
              key={price}
              type="button"
              onClick={() => {
                setTier(price);
                setIsOpen(true);
              }}
              className={`cursor-pointer rounded-[3px] px-3 py-1 text-xs font-medium tabular-nums transition-colors ${
                tier === price
                  ? "bg-[#F3F1EC] text-[#0A0A0C]"
                  : "text-[#8F8B84] hover:text-[#F3F1EC]"
              }`}
            >
              ₹{price}
            </button>
          ))}
        </div>

        <button
          type="button"
          data-testid="toggle-box-btn"
          onClick={() => {
            setHoveredPart(null);
            setIsOpen((prev) => !prev);
          }}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            isOpen
              ? "bg-white/[0.1] text-[#F3F1EC] hover:bg-white/[0.18]"
              : "bg-[#E86A28] text-[#0A0A0C] hover:bg-[#f27a38]"
          }`}
        >
          {isOpen ? (
            <>
              <Lock className="h-3 w-3" />
              Seal Box
            </>
          ) : (
            <>
              <Unlock className="h-3 w-3" />
              Open Box
            </>
          )}
        </button>
      </div>

      <div className="mt-2 flex items-center justify-between px-2 text-[11px] text-[#6E6B65]">
        <span>
          <span className="text-[#D6D2CA]">{TIER_META[tier].name}</span> ·{" "}
          {TIER_META[tier].summary}
        </span>
        <span className="hidden sm:inline">Drag to spin</span>
      </div>
    </div>
  );
}
