"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import type { RevealedPass } from "@/types/squad";

interface RevealCardFlipProps {
  isRevealed: boolean;
  revealedPass: RevealedPass | null;
  frontFace: ReactNode;
  mapSlot?: ReactNode;
  qrSlot?: ReactNode;
  scenesSlot?: ReactNode;
}

export function RevealCardFlip({
  isRevealed,
  revealedPass,
  frontFace,
  mapSlot,
  qrSlot,
  scenesSlot,
}: RevealCardFlipProps) {
  return (
    <div style={{ perspective: 1200 }} className="w-full">
      <motion.div
        animate={{ rotateY: isRevealed ? 180 : 0 }}
        transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformStyle: "preserve-3d" }}
        className="relative w-full"
      >
        {/* Front Face: Sealed Mystery Card */}
        <div
          style={{ backfaceVisibility: "hidden" }}
          className={isRevealed ? "pointer-events-none invisible absolute inset-0" : "relative"}
        >
          {frontFace}
        </div>

        {/* Back Face: Unveiled Venue + Combo + QR + Scenes */}
        <div
          data-testid="revealed-venue-card"
          style={{
            backfaceVisibility: "hidden",
            transform: "rotateY(180deg)",
          }}
          className={isRevealed ? "relative" : "pointer-events-none invisible absolute inset-0"}
        >
          {revealedPass && (
            <div className="divide-y divide-white/[0.08] rounded-[4px] border border-white/[0.14] bg-[#101013]">
              {/* Top Venue Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-6">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-semibold tracking-[0.2em] text-[#E86A28] uppercase">
                    T-45 Mystery Unveiled
                  </span>
                  <h2
                    data-testid="revealed-venue-name"
                    className="font-display text-3xl font-medium tracking-tight text-[#F3F1EC] sm:text-4xl"
                  >
                    {revealedPass.venue.name}
                  </h2>
                  <p className="text-xs text-[#8F8B84]">
                    {revealedPass.venue.address} ({revealedPass.venue.distance_km.toFixed(1)} km away)
                  </p>
                </div>

                <div className="flex flex-col items-start gap-1.5 text-xs tabular-nums sm:ml-auto sm:items-end">
                  <span className="font-semibold text-[#F3F1EC]">
                    {revealedPass.venue.rating.toFixed(1)}★ Rated
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#8F8B84]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Paid in Full · ₹0 Due at Table
                  </span>
                </div>
              </div>

              {/* Fixed Veg & Non-Veg Combo Breakdown */}
              <div className="grid divide-y divide-white/[0.08] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                {revealedPass.veg_count > 0 && (
                  <div className="space-y-2 p-6">
                    <div className="text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase">
                      Vegetarian Spread ({revealedPass.veg_count} Pax)
                    </div>
                    <ul className="space-y-1.5 text-xs text-[#E6E3DC]">
                      {revealedPass.veg_combo_items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {revealedPass.non_veg_count > 0 && (
                  <div className="space-y-2 p-6">
                    <div className="text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase">
                      Non-Vegetarian Spread ({revealedPass.non_veg_count} Pax)
                    </div>
                    <ul className="space-y-1.5 text-xs text-[#E6E3DC]">
                      {revealedPass.non_veg_combo_items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {qrSlot && <div className="p-6">{qrSlot}</div>}
              {mapSlot && <div className="p-6">{mapSlot}</div>}
              {scenesSlot && <div className="p-6">{scenesSlot}</div>}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
