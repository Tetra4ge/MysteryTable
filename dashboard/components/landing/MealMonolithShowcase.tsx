"use client";

import { Component, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { Layers, Minimize2 } from "lucide-react";
import type { MonolithPart, MonolithTier } from "@/components/landing/MealMonolithScene";

const MealMonolithScene = dynamic(
  () =>
    import("@/components/landing/MealMonolithScene").then((mod) => mod.MealMonolithScene),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center">
        <div className="flex items-center gap-2 text-xs text-[#6E6B65]">
          <Layers className="h-4 w-4 animate-pulse text-[#E86A28]" />
          <span>Loading 3D meal stack...</span>
        </div>
      </div>
    ),
  }
);

const PART_LABELS: Record<Exclude<MonolithPart, null>, string> = {
  base: "01 · All-In Fare Base — GST & service included (₹0 due)",
  snack: "02 · Chill Byte Plate — Artisanal crostini & bites",
  veg: "02 · Veg Ceramic Half — Balanced for Veg squad mates",
  nonveg: "02 · Non-Veg Slate Half — Balanced for Non-Veg mates",
  dessert: "03 · Basque Cheesecake Slab — Added in ₹399 tier",
  drink: "04 · House Cold Brew — Included with every seat",
  mocktail: "04 · Amber Botanical Mocktail — Added in ₹399 tier",
};

const TIER_SUMMARY: Record<MonolithTier, { name: string; layers: string }> = {
  199: { name: "Chill Byte", layers: "3 layers · Snack plate + Cold Brew" },
  299: { name: "Squad Feast", layers: "3 layers · Veg/Non-Veg Split + Cold Brew" },
  399: { name: "Rooftop Social", layers: "4 layers · Split + Cheesecake + 2 Drinks" },
};

class MonolithErrorBoundary extends Component<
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

function StaticMonolithFallback({ tier }: { tier: MonolithTier }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-6 text-center">
      <Layers className="h-6 w-6 text-[#E86A28]" />
      <p className="font-display text-2xl text-[#F3F1EC]">
        ₹{tier} · {TIER_SUMMARY[tier].name}
      </p>
      <p className="text-xs text-[#8F8B84]">{TIER_SUMMARY[tier].layers}</p>
    </div>
  );
}

export interface MealMonolithShowcaseProps {
  tier?: MonolithTier;
  onTierChange?: (tier: MonolithTier) => void;
}

export function MealMonolithShowcase({
  tier: controlledTier,
  onTierChange,
}: MealMonolithShowcaseProps) {
  const [internalTier, setInternalTier] = useState<MonolithTier>(299);
  const tier = controlledTier ?? internalTier;
  const setTier = (next: MonolithTier) => {
    if (onTierChange) {
      onTierChange(next);
    } else {
      setInternalTier(next);
    }
  };
  const [exploded, setExploded] = useState(true);
  const [hoveredPart, setHoveredPart] = useState<MonolithPart>(null);
  const [webglLost, setWebglLost] = useState(false);

  return (
    <div
      data-testid="meal-monolith-showcase"
      className="mx-auto w-full max-w-[520px]"
    >
      {/* Borderless floating exploded stack directly on #0A0A0C hero canvas */}
      <div className="relative h-[400px] w-full select-none sm:h-[440px]">
        {webglLost ? (
          <StaticMonolithFallback tier={tier} />
        ) : (
          <MonolithErrorBoundary fallback={<StaticMonolithFallback tier={tier} />}>
            <MealMonolithScene
              tier={tier}
              exploded={exploded}
              onHoverPart={setHoveredPart}
              onContextLost={() => setWebglLost(true)}
            />
          </MonolithErrorBoundary>
        )}

        {hoveredPart && (
          <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 whitespace-nowrap border-b border-[#E86A28] bg-[#0A0A0C]/75 px-3 py-1 text-[11px] font-medium tracking-wide text-[#F3F1EC] backdrop-blur-sm">
            {PART_LABELS[hoveredPart]}
          </div>
        )}
      </div>

      {/* Unified borderless hairline tier & explode controls */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] px-1 pt-3.5">
        <div
          role="tablist"
          aria-label="Select fixed meal tier"
          className="flex items-center gap-4"
        >
          {([199, 299, 399] as const).map((price) => {
            const active = tier === price;
            return (
              <button
                key={price}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setTier(price);
                  setExploded(true);
                }}
                className={`cursor-pointer border-b-2 pb-1 text-xs font-medium tabular-nums transition-colors ${
                  active
                    ? "border-[#E86A28] text-[#F3F1EC]"
                    : "border-transparent text-[#6E6B65] hover:text-[#D6D2CA]"
                }`}
              >
                ₹{price}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          data-testid="toggle-explode-btn"
          onClick={() => setExploded((prev) => !prev)}
          className={`inline-flex cursor-pointer items-center gap-1.5 border-b border-transparent pb-1 text-xs font-medium transition-colors ${
            exploded
              ? "text-[#D6D2CA] hover:border-white/[0.3] hover:text-[#F3F1EC]"
              : "text-[#E86A28] hover:border-[#E86A28] hover:text-[#F3F1EC]"
          }`}
        >
          {exploded ? (
            <>
              <Minimize2 className="h-3 w-3" />
              Stack
            </>
          ) : (
            <>
              <Layers className="h-3 w-3" />
              Explode
            </>
          )}
        </button>
      </div>

      <div className="mt-2.5 flex items-center justify-between px-1 text-[11px] text-[#6E6B65]">
        <span>
          <span className="text-[#D6D2CA]">{TIER_SUMMARY[tier].name}</span> ·{" "}
          {TIER_SUMMARY[tier].layers}
        </span>
        <span className="hidden sm:inline">Move pointer or drag</span>
      </div>
    </div>
  );
}
