"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Lock, MapPin, ShieldCheck } from "lucide-react";

type PreviewPhase = "sealed" | "unveiled";

const SEALED_CLUES = [
  { code: "01", text: "7 min ride from campus (under 1.5 km)" },
  { code: "02", text: "4.6★ Roastery & Garden · Quiet corner table" },
  { code: "03", text: "Cold brew + sourdough crostini included (₹430 value)" },
];

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function MysteryPassShowcase() {
  const [phase, setPhase] = useState<PreviewPhase>("sealed");
  const [paused, setPaused] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(44 * 60 + 59);

  // Subtle ticking clock when viewing the "Hidden" state
  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 2640 ? 44 * 60 + 59 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Gentle auto-toggle between "Before 45 mins" and "45 mins before" unless user interacts
  useEffect(() => {
    if (paused) return;
    const cycle = setInterval(() => {
      setPhase((prev) => (prev === "sealed" ? "unveiled" : "sealed"));
    }, 5200);
    return () => clearInterval(cycle);
  }, [paused]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div
      className="mx-auto w-full max-w-[460px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="overflow-hidden rounded-[4px] border border-white/[0.12] bg-[#101013]">
        {/* Header + Plain-English Phase Switch */}
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E86A28]" />
            <span className="font-mono text-[11px] tracking-[0.14em] text-[#8F8B84] uppercase">
              Room MYST-4K9P
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Preview hidden vs unlocked pass"
            className="inline-flex rounded-[3px] border border-white/[0.1] bg-[#0A0A0C] p-0.5 text-[11px]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={phase === "sealed"}
              onClick={() => {
                setPaused(true);
                setPhase("sealed");
              }}
              className={`cursor-pointer rounded-[2px] px-2.5 py-1 font-medium transition-colors duration-200 ${
                phase === "sealed"
                  ? "bg-[#F3F1EC] text-[#0A0A0C]"
                  : "text-[#8F8B84] hover:text-[#F3F1EC]"
              }`}
            >
              Wait State
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={phase === "unveiled"}
              onClick={() => {
                setPaused(true);
                setPhase("unveiled");
              }}
              className={`cursor-pointer rounded-[2px] px-2.5 py-1 font-medium transition-colors duration-200 ${
                phase === "unveiled"
                  ? "bg-[#F3F1EC] text-[#0A0A0C]"
                  : "text-[#8F8B84] hover:text-[#F3F1EC]"
              }`}
            >
              Unlocked
            </button>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {phase === "sealed" ? (
            <motion.div
              key="sealed"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.28, ease: EASE_OUT }}
              className="divide-y divide-white/[0.08]"
            >
              {/* Animated Neighborhood Area Radar */}
              <div className="relative h-44 overflow-hidden bg-[#0C0C0F]">
                <svg viewBox="0 0 400 180" className="h-full w-full" aria-hidden="true">
                  <g stroke="rgba(255,255,255,0.06)" strokeWidth="1">
                    <path d="M0 36 L400 58" />
                    <path d="M0 98 L400 78" />
                    <path d="M0 144 L400 128" />
                    <path d="M68 0 L92 180" />
                    <path d="M168 0 L152 180" />
                    <path d="M268 0 L288 180" />
                    <path d="M346 0 L328 180" />
                  </g>
                  <circle
                    cx="222"
                    cy="88"
                    r="56"
                    fill="rgba(232,106,40,0.06)"
                    stroke="rgba(243,241,236,0.24)"
                    strokeDasharray="3 4"
                    strokeWidth="1"
                  />
                  {/* Calm expanding pulse */}
                  <motion.circle
                    cx="222"
                    cy="88"
                    r="24"
                    fill="none"
                    stroke="rgba(232,106,40,0.65)"
                    strokeWidth="1"
                    animate={{ r: [22, 54], opacity: [0.65, 0] }}
                    transition={{ duration: 2.6, repeat: Infinity, ease: "easeOut" }}
                  />
                  <circle cx="222" cy="88" r="4" fill="#E86A28" />
                </svg>

                <div className="absolute inset-x-4 bottom-3 flex items-center justify-between text-[11px] text-[#8F8B84]">
                  <span>Exact café is inside this ~1 km zone</span>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] tracking-[0.12em] text-[#D6D2CA] uppercase">
                    <Lock className="h-3 w-3 text-[#E86A28]" />
                    Secret
                  </span>
                </div>
              </div>

              {/* Status & Price */}
              <div className="flex items-baseline justify-between gap-4 px-6 py-4">
                <div>
                  <p className="text-[10px] font-medium tracking-[0.18em] text-[#8F8B84] uppercase">
                    What you see until 45 mins before
                  </p>
                  <h3 className="font-display mt-1 text-2xl font-medium text-[#F3F1EC] italic">
                    Surprise Café Locked In
                  </h3>
                </div>
                <span className="shrink-0 text-lg font-semibold text-[#F3F1EC] tabular-nums">
                  ₹199
                </span>
              </div>

              {/* Clues */}
              <ul className="divide-y divide-white/[0.06] px-6">
                {SEALED_CLUES.map((item) => (
                  <li
                    key={item.code}
                    className="flex items-baseline gap-4 py-3 text-xs leading-relaxed text-[#D6D2CA]"
                  >
                    <span className="font-mono text-[10px] text-[#6E6B65]">
                      {item.code}
                    </span>
                    <span>{item.text}</span>
                  </li>
                ))}
              </ul>

              {/* Countdown Footer */}
              <div className="flex items-center justify-between px-6 py-3.5 text-[11px]">
                <span className="font-mono text-[#D6D2CA] tabular-nums">
                  00:{mins}:{secs} until name drops
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#D6D2CA]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#E86A28]" />
                  4 / 4 Paid
                </span>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="unveiled"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.28, ease: EASE_OUT }}
              className="divide-y divide-white/[0.08]"
            >
              <div className="px-6 py-5">
                <div className="flex items-center justify-between text-[10px] font-medium tracking-[0.16em] uppercase">
                  <span className="inline-flex items-center gap-1.5 text-[#F3F1EC]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#E86A28]" />
                    Unlocked 45 mins before dining
                  </span>
                  <span className="text-[#8F8B84] tabular-nums">4:00 PM · 4 Seats</span>
                </div>

                <h3 className="font-display mt-3 text-3xl font-medium text-[#F3F1EC]">
                  Baci Baci Osteria &amp; Roastery
                </h3>
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-[#8F8B84]">
                  <MapPin className="h-3.5 w-3.5 text-[#E86A28]" />
                  80 Feet Road, Koramangala · 1.4 km away
                </p>
              </div>

              {/* Pre-balanced meal breakdown */}
              <div className="grid grid-cols-2 divide-x divide-white/[0.08]">
                <div className="p-5">
                  <span className="text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase">
                    2× Veg Meals
                  </span>
                  <p className="mt-2 text-xs leading-relaxed text-[#D6D2CA]">
                    Truffle Mushroom Crostini &amp; Cold Brew
                  </p>
                </div>
                <div className="p-5">
                  <span className="text-[10px] font-semibold tracking-[0.18em] text-[#E86A28] uppercase">
                    2× Non-Veg Meals
                  </span>
                  <p className="mt-2 text-xs leading-relaxed text-[#D6D2CA]">
                    Smoked Pesto Chicken Panini &amp; Iced Coffee
                  </p>
                </div>
              </div>

              {/* Single-scan Check-In QR */}
              <div className="flex items-center justify-between bg-[#0D0D10] px-6 py-4">
                <div>
                  <p className="text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase">
                    Your Table Pass
                  </p>
                  <p className="mt-0.5 text-xs text-[#F3F1EC]">
                    Show this QR when you walk in — ₹0 left to pay
                  </p>
                </div>
                <svg
                  viewBox="0 0 40 40"
                  className="h-10 w-10 shrink-0 rounded-[2px] bg-[#F3F1EC] p-1 text-[#0A0A0C]"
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

              {/* After-Meal Option */}
              <div className="flex items-center justify-between px-6 py-3.5 text-xs">
                <div className="text-[#8F8B84]">
                  <span className="text-[#F3F1EC]">Nearby Tonight:</span> Acoustic Vinyl
                  Night · 600m walk
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#E86A28] tabular-nums">
                  7:15 PM
                  <ArrowUpRight className="h-3 w-3" />
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
