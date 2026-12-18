"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Flame,
  Leaf,
  MapPin,
  QrCode,
  Sparkles,
  Star,
  Ticket,
} from "lucide-react";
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
            <div className="rounded-2xl border border-emerald-500/40 bg-[#141821] p-6 space-y-5 shadow-xl shadow-emerald-500/5">
              {/* Top Venue Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#232938] pb-4">
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FC8019]/15 px-3 py-1 text-[11px] font-bold text-[#FC8019]">
                    <Sparkles className="h-3 w-3" />
                    T-45 Mystery Unveiled!
                  </span>
                  <h2
                    data-testid="revealed-venue-name"
                    className="text-2xl font-extrabold tracking-tight text-zinc-50"
                  >
                    {revealedPass.venue.name}
                  </h2>
                  <p className="flex items-center gap-1.5 text-xs text-zinc-400">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#FC8019]" />
                    <span>
                      {revealedPass.venue.address} ({revealedPass.venue.distance_km.toFixed(1)} km
                      away)
                    </span>
                  </p>
                </div>

                <div className="flex flex-col items-end gap-2">
                  <span className="inline-flex items-center gap-1 rounded-xl bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-300">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {revealedPass.venue.rating.toFixed(1)}★
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Paid in Full • ₹0 Due at Table
                  </span>
                </div>
              </div>

              {/* Fixed Veg & Non-Veg Combo Breakdown */}
              <div className="grid gap-3 sm:grid-cols-2">
                {revealedPass.veg_count > 0 && (
                  <div className="rounded-xl border border-emerald-500/30 bg-[#0B0D12] p-4 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                      <Leaf className="h-3.5 w-3.5" />
                      Veg Combo ({revealedPass.veg_count} Pax)
                    </div>
                    <ul className="space-y-1 text-xs text-zinc-200">
                      {revealedPass.veg_combo_items.map((item) => (
                        <li key={item} className="flex items-center gap-1.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {revealedPass.non_veg_count > 0 && (
                  <div className="rounded-xl border border-[#FC8019]/30 bg-[#0B0D12] p-4 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#FC8019]">
                      <Flame className="h-3.5 w-3.5" />
                      Non-Veg Combo ({revealedPass.non_veg_count} Pax)
                    </div>
                    <ul className="space-y-1 text-xs text-zinc-200">
                      {revealedPass.non_veg_combo_items.map((item) => (
                        <li key={item} className="flex items-center gap-1.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#FC8019]" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Phase 7 Slots: Map, QR Pass, and Paired Swiggy Scenes Event */}
              <div className="grid gap-4 sm:grid-cols-2">
                {mapSlot ? (
                  mapSlot
                ) : (
                  <div className="rounded-xl border border-[#232938] bg-[#0B0D12] p-4 text-xs text-zinc-300 space-y-1">
                    <p className="font-bold text-zinc-100">Exact Pin Coordinates</p>
                    <p className="font-mono text-[11px] text-zinc-400">
                      {revealedPass.venue.lat.toFixed(5)}, {revealedPass.venue.lng.toFixed(5)}
                    </p>
                  </div>
                )}

                {qrSlot ? (
                  qrSlot
                ) : (
                  <div
                    data-testid="qr-payload-preview"
                    className="rounded-xl border border-[#232938] bg-[#0B0D12] p-4 text-xs text-zinc-300 space-y-1"
                  >
                    <div className="flex items-center gap-1.5 font-bold text-zinc-100">
                      <QrCode className="h-4 w-4 text-[#FC8019]" />
                      <span>Table Check-In Pass</span>
                    </div>
                    <p className="break-all font-mono text-[11px] text-emerald-300">
                      {revealedPass.qr_payload || revealedPass.qr_signature}
                    </p>
                  </div>
                )}
              </div>

              {scenesSlot ? (
                scenesSlot
              ) : revealedPass.paired_scenes_event ? (
                <div
                  data-testid="scenes-pairing-preview"
                  className="rounded-xl border border-violet-500/35 bg-violet-500/10 p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-violet-300">
                      <Ticket className="h-3.5 w-3.5" />
                      Swiggy Scenes Evening Pairing • {revealedPass.paired_scenes_event.category}
                    </span>
                    <p className="text-sm font-bold text-zinc-50">
                      {revealedPass.paired_scenes_event.title}
                    </p>
                    <p className="text-xs text-zinc-300">
                      {revealedPass.paired_scenes_event.venue_name}
                      {revealedPass.paired_scenes_event.start_time_display
                        ? ` • ${revealedPass.paired_scenes_event.start_time_display}`
                        : ""}
                      {typeof revealedPass.paired_scenes_event.distance_from_cafe_km === "number"
                        ? ` • ${revealedPass.paired_scenes_event.distance_from_cafe_km.toFixed(1)} km from cafe`
                        : ""}
                    </p>
                  </div>
                  {typeof revealedPass.paired_scenes_event.price_inr === "number" && (
                    <span className="rounded-lg bg-violet-500/20 px-3 py-1.5 text-xs font-bold text-violet-200">
                      ₹{revealedPass.paired_scenes_event.price_inr} / ticket
                    </span>
                  )}
                </div>
              ) : null}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
