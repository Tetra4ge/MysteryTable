"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  Clock,
  Compass,
  Lock,
  MapPin,
  Music,
  Sparkles,
  Unlock,
} from "lucide-react";

type PreviewPhase = "sealed" | "unveiled";

const SEALED_CLUES = [
  "1.4 km from Campus Hub · 7 min scooty ride",
  "4.6★ Roastery & Conservatory · Sunlit acoustic corner",
  "Single-origin cold brews & brioche plates · ₹430 value",
];

export function MysteryPassShowcase() {
  const [phase, setPhase] = useState<PreviewPhase>("sealed");

  return (
    <div className="relative mx-auto w-full max-w-[460px]">
      {/* Warm atmospheric candlelight behind the pass */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-[8px] bg-gradient-to-tr from-[#FC8019]/12 via-[#E5C185]/6 to-transparent blur-3xl"
      />

      <div className="relative overflow-hidden rounded-[6px] border border-white/[0.11] bg-gradient-to-b from-[#161318] via-[#100E12] to-[#0A090C] shadow-[0_30px_90px_rgba(0,0,0,0.75)]">
        {/* Top Champagne Hairline Bar + Interactive State Switch */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#FC8019] shadow-[0_0_10px_#FC8019]" />
            <span className="font-mono text-[11px] tracking-[0.22em] text-[#A89F94] uppercase">
              MTOK · 8E4C
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Preview sealed vs unveiled state"
            className="inline-flex rounded-[4px] border border-white/[0.09] bg-black/40 p-0.5 text-[11px]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={phase === "sealed"}
              onClick={() => setPhase("sealed")}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-[3px] px-3 py-1 font-medium transition-all duration-300 ${
                phase === "sealed"
                  ? "bg-[#F5EFE6] text-[#080709] shadow-sm"
                  : "text-[#A89F94] hover:text-[#F5EFE6]"
              }`}
            >
              <Lock className="h-2.5 w-2.5" />
              Sealed
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={phase === "unveiled"}
              onClick={() => setPhase("unveiled")}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-[3px] px-3 py-1 font-medium transition-all duration-300 ${
                phase === "unveiled"
                  ? "bg-[#E5C185] text-[#080709] shadow-sm"
                  : "text-[#A89F94] hover:text-[#F5EFE6]"
              }`}
            >
              <Unlock className="h-2.5 w-2.5" />
              T-45 Reveal
            </button>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {phase === "sealed" ? (
            <motion.div
              key="sealed"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="p-6"
            >
              {/* Custom Architectural Blurred Radar Map Vector */}
              <div className="relative mb-6 h-44 overflow-hidden rounded-[5px] border border-white/[0.08] bg-[#0B090D]">
                <svg
                  viewBox="0 0 400 180"
                  className="h-full w-full opacity-80"
                  aria-hidden="true"
                >
                  <defs>
                    <radialGradient id="zoneGlow" cx="56%" cy="50%" r="42%">
                      <stop offset="0%" stopColor="#FC8019" stopOpacity="0.28" />
                      <stop offset="65%" stopColor="#E5C185" stopOpacity="0.08" />
                      <stop offset="100%" stopColor="#0B090D" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  {/* Subtle neighborhood street geometry */}
                  <g stroke="rgba(245,239,230,0.08)" strokeWidth="1">
                    <path d="M0 36 L400 58" />
                    <path d="M0 98 L400 78" />
                    <path d="M0 144 L400 128" />
                    <path d="M68 0 L92 180" />
                    <path d="M168 0 L152 180" />
                    <path d="M268 0 L288 180" />
                    <path d="M346 0 L328 180" />
                  </g>
                  {/* Blurred 950m zone */}
                  <circle cx="222" cy="88" r="68" fill="url(#zoneGlow)" />
                  <circle
                    cx="222"
                    cy="88"
                    r="56"
                    fill="none"
                    stroke="#E5C185"
                    strokeOpacity="0.4"
                    strokeDasharray="3 4"
                    strokeWidth="1.2"
                  />
                  <circle
                    cx="222"
                    cy="88"
                    r="28"
                    fill="none"
                    stroke="#FC8019"
                    strokeOpacity="0.45"
                    strokeWidth="1"
                  />
                  {/* Offset mystery anchor center (not exact cafe location) */}
                  <circle cx="222" cy="88" r="4" fill="#E5C185" />
                </svg>

                <div className="absolute inset-x-3 bottom-3 flex items-center justify-between rounded-[4px] border border-white/[0.08] bg-[#0E0C10]/85 px-3 py-2 backdrop-blur-md">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#F5EFE6]">
                    <Compass className="h-3.5 w-3.5 text-[#E5C185]" />
                    950m Masked Zone · Venue Encrypted
                  </span>
                  <span className="font-mono text-[10px] tracking-wider text-[#FC8019] uppercase">
                    Anti-Spoiler
                  </span>
                </div>
              </div>

              {/* Header */}
              <div className="flex items-baseline justify-between">
                <div>
                  <p className="text-[10px] font-semibold tracking-[0.22em] text-[#E5C185] uppercase">
                    Sealed Afternoon Dispatch
                  </p>
                  <h3 className="font-display mt-1 text-2xl font-semibold text-[#F5EFE6] italic">
                    Awaiting Forty-Five Minute Unveil
                  </h3>
                </div>
                <span className="font-mono text-sm font-semibold text-[#FC8019] tabular-nums">
                  ₹199
                </span>
              </div>

              {/* Clues */}
              <ul className="mt-5 space-y-2.5 border-t border-white/[0.08] pt-4">
                {SEALED_CLUES.map((clue) => (
                  <li
                    key={clue}
                    className="flex items-start gap-2.5 text-xs leading-relaxed text-[#D7CFC5]"
                  >
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5C185]" />
                    <span>{clue}</span>
                  </li>
                ))}
              </ul>

              {/* Footer */}
              <div className="mt-6 flex items-center justify-between border-t border-white/[0.08] pt-4 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-mono text-[#F5EFE6] tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-[#FC8019]" />
                  00:44:59 to Pin Drop
                </span>
                <span className="inline-flex items-center gap-1.5 text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />4 / 4 Shares Locked
                </span>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="unveiled"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="p-6"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[10px] font-semibold tracking-[0.16em] text-emerald-300 uppercase">
                  <CheckCircle2 className="h-3 w-3" />
                  Unlocked at T-45 Mins
                </span>
                <span className="text-[11px] font-medium text-[#A89F94]">
                  4:00 PM · Table for 4
                </span>
              </div>

              <div className="mt-5">
                <h3 className="font-display text-3xl leading-tight font-semibold text-[#F5EFE6]">
                  Baci Baci Osteria &amp; Roastery
                </h3>
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-[#A89F94]">
                  <MapPin className="h-3.5 w-3.5 text-[#FC8019]" />
                  80 Feet Road, Koramangala 4th Block · 1.4 km away
                </p>
              </div>

              {/* Pre-settled Tasting Courses */}
              <div className="mt-5 grid grid-cols-2 gap-3 rounded-[5px] border border-white/[0.08] bg-black/35 p-4">
                <div>
                  <span className="text-[10px] font-semibold tracking-[0.18em] text-emerald-300 uppercase">
                    2× Pure Veg Spread
                  </span>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#D7CFC5]">
                    Truffle Mushroom Crostini + House Cold Brew
                  </p>
                </div>
                <div className="border-l border-white/[0.08] pl-3">
                  <span className="text-[10px] font-semibold tracking-[0.18em] text-[#FC8019] uppercase">
                    2× Non-Veg Spread
                  </span>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#D7CFC5]">
                    Smoked Pesto Chicken Panini + Iced Pour-Over
                  </p>
                </div>
              </div>

              {/* Minimal Geometric QR Ticket Strip */}
              <div className="mt-4 flex items-center justify-between rounded-[5px] border border-[#E5C185]/25 bg-gradient-to-r from-[#E5C185]/10 to-transparent px-4 py-3">
                <div>
                  <p className="text-[10px] font-semibold tracking-[0.18em] text-[#E5C185] uppercase">
                    Prepaid Host Pass
                  </p>
                  <p className="mt-0.5 text-xs text-[#F5EFE6]">
                    Bill already settled · Scan at host desk
                  </p>
                </div>
                <svg
                  viewBox="0 0 40 40"
                  className="h-10 w-10 shrink-0 rounded-[4px] bg-[#F5EFE6] p-1 text-[#080709]"
                  aria-label="Preview check-in QR emblem"
                >
                  <rect x="3" y="3" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" />
                  <rect x="7" y="7" width="4" height="4" fill="currentColor" />
                  <rect x="25" y="3" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" />
                  <rect x="29" y="7" width="4" height="4" fill="currentColor" />
                  <rect x="3" y="25" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" />
                  <rect x="7" y="29" width="4" height="4" fill="currentColor" />
                  <rect x="20" y="20" width="5" height="5" fill="currentColor" />
                  <rect x="28" y="24" width="4" height="8" fill="currentColor" />
                  <rect x="20" y="31" width="6" height="5" fill="currentColor" />
                </svg>
              </div>

              {/* Paired Swiggy Scenes */}
              <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-4 text-xs">
                <span className="inline-flex items-center gap-2 text-[#D7CFC5]">
                  <Music className="h-3.5 w-3.5 text-[#E5C185]" />
                  <span>
                    <strong className="font-medium text-[#F5EFE6]">After-Hours Scene:</strong>{" "}
                    Acoustic Vinyl Night · 600m walk
                  </span>
                </span>
                <span className="font-mono text-[11px] text-[#E5C185]">7:15 PM</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
