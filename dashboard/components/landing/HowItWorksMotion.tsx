"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Lock, MapPin, QrCode, Users } from "lucide-react";

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface WalkthroughStep {
  num: string;
  title: string;
  plainTitle: string;
  description: string;
  highlight: string;
}

const STEPS: WalkthroughStep[] = [
  {
    num: "01",
    title: "Gather Your Friends",
    plainTitle: "Start a room in 10 seconds",
    description:
      "Sign in with your college email, pick your budget (₹199, ₹299, or ₹399), and share one simple room code with 2 to 8 friends. Everyone taps Veg or Non-Veg.",
    highlight: "No debating over 20 restaurants",
  },
  {
    num: "02",
    title: "Surprise Café Picked",
    plainTitle: "Top-rated café, kept secret",
    description:
      "Our system finds a 4.2★+ neighborhood café near campus with quiet afternoon tables (2:30 – 6:30 PM). You see helpful clues and the area, while the name stays hidden.",
    highlight: "Up to 50% off regular menu prices",
  },
  {
    num: "03",
    title: "Pay Your Share Once",
    plainTitle: "Zero bill-splitting later",
    description:
      "Every friend pays their own fixed ₹199–₹399 share upfront in the app. Taxes, service charge, and food platters for Veg and Non-Veg guests are already settled.",
    highlight: "Nothing left to pay at the table",
  },
  {
    num: "04",
    title: "Name Unlocks at T-45",
    plainTitle: "Address & QR drop 45 mins prior",
    description:
      "Forty-five minutes before you eat, everyone gets the exact café address, walking/riding directions, and a single table QR pass. Just show up and eat.",
    highlight: "Plus nearby evening events if you stay out",
  },
];

function StepOneVisual() {
  const members = [
    { initials: "AR", name: "Aarav", diet: "Veg", color: "bg-[#F3F1EC]" },
    { initials: "SN", name: "Sneha", diet: "Non-Veg", color: "bg-[#E86A28]" },
    { initials: "RK", name: "Rohan", diet: "Veg", color: "bg-[#F3F1EC]" },
    { initials: "MD", name: "Meera", diet: "Non-Veg", color: "bg-[#E86A28]" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-[4px] border border-white/[0.08] bg-[#0A0A0C] px-4 py-3">
        <div>
          <p className="text-[10px] tracking-[0.16em] text-[#8F8B84] uppercase">
            Invite Code Shared in Group Chat
          </p>
          <p className="mt-1 font-mono text-base font-semibold tracking-[0.2em] text-[#F3F1EC]">
            MYST-4K9P
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/[0.1] px-2.5 py-1 text-[11px] text-[#D6D2CA]">
          <Users className="h-3.5 w-3.5 text-[#E86A28]" />4 Friends
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {members.map((m, idx) => (
          <motion.div
            key={m.initials}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.14, duration: 0.35, ease: EASE_OUT }}
            className="flex items-center justify-between rounded-[4px] border border-white/[0.08] bg-[#0A0A0C] px-3.5 py-2.5"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.14] text-[11px] font-semibold text-[#F3F1EC]">
                {m.initials}
              </span>
              <span className="text-xs font-medium text-[#F3F1EC]">{m.name}</span>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] text-[#8F8B84]">
              <span className={`h-1.5 w-1.5 rounded-full ${m.color}`} />
              {m.diet}
            </span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function StepTwoVisual() {
  const candidates = [
    { label: "Neighbourhood Roastery · 4.6★", dist: "1.1 km", chosen: true },
    { label: "Sunlit Courtyard Bistro · 4.4★", dist: "1.8 km", chosen: false },
    { label: "Boardgame & Brew Lounge · 4.5★", dist: "2.3 km", chosen: false },
  ];

  return (
    <div className="space-y-3">
      {candidates.map((c, idx) => (
        <motion.div
          key={c.label}
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: idx * 0.12, duration: 0.32, ease: EASE_OUT }}
          className={`flex items-center justify-between rounded-[4px] border px-4 py-3 ${
            c.chosen
              ? "border-[#E86A28]/70 bg-[#151110]"
              : "border-white/[0.06] bg-[#0A0A0C] opacity-45"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {c.chosen ? (
              <Lock className="h-3.5 w-3.5 text-[#E86A28]" />
            ) : (
              <span className="h-1.5 w-1.5 rounded-full bg-[#6E6B65]" />
            )}
            <span className="text-xs font-medium text-[#F3F1EC]">
              {c.chosen ? "Secret Match Locked (Name Hidden)" : c.label}
            </span>
          </div>
          <span className="font-mono text-[11px] text-[#8F8B84] tabular-nums">
            {c.dist}
          </span>
        </motion.div>
      ))}
      <p className="pt-1 text-[11px] text-[#8F8B84]">
        Only clues are shown first: <span className="text-[#F3F1EC]">4.6★ · ~₹580 menu value for ₹299</span>
      </p>
    </div>
  );
}

function StepThreeVisual() {
  const shares = ["Aarav", "Sneha", "Rohan", "Meera"];

  return (
    <div className="space-y-2.5">
      {shares.map((name, idx) => (
        <motion.div
          key={name}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: idx * 0.14, duration: 0.3, ease: EASE_OUT }}
          className="flex items-center justify-between rounded-[4px] border border-white/[0.08] bg-[#0A0A0C] px-4 py-2.5"
        >
          <span className="text-xs font-medium text-[#F3F1EC]">{name}</span>
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: idx * 0.14 + 0.18, duration: 0.2 }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D6D2CA] tabular-nums"
          >
            <Check className="h-3.5 w-3.5 text-[#E86A28]" />
            ₹299 Paid
          </motion.span>
        </motion.div>
      ))}
      <div className="flex items-center justify-between border-t border-white/[0.08] pt-2.5 text-xs">
        <span className="text-[#8F8B84]">Bill remaining at café</span>
        <span className="font-semibold text-[#F3F1EC] tabular-nums">₹0</span>
      </div>
    </div>
  );
}

function StepFourVisual() {
  return (
    <div className="space-y-3.5">
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
        className="rounded-[4px] border border-white/[0.16] bg-[#0A0A0C] p-4"
      >
        <div className="flex items-center justify-between text-[10px] tracking-[0.16em] text-[#D6D2CA] uppercase">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E86A28]" />
            Unlocked 45 Mins Before Dining
          </span>
          <span className="text-[#8F8B84]">4:00 PM</span>
        </div>
        <h4 className="font-display mt-2 text-2xl font-medium text-[#F3F1EC]">
          Third Wave Roastery &amp; Bakehouse
        </h4>
        <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#A8A49C]">
          <MapPin className="h-3.5 w-3.5 text-[#E86A28]" />
          80 Feet Road, Koramangala · 6 mins away
        </p>
      </motion.div>

      <div className="flex items-center justify-between rounded-[4px] border border-white/[0.08] bg-[#0A0A0C] px-4 py-3 text-xs">
        <div>
          <p className="font-medium text-[#F3F1EC]">Group Table QR Ready</p>
          <p className="mt-0.5 text-[11px] text-[#8F8B84]">
            2 Veg + 2 Non-Veg platters already sent to kitchen
          </p>
        </div>
        <QrCode className="h-4 w-4 shrink-0 text-[#D6D2CA]" />
      </div>
    </div>
  );
}

export function HowItWorksMotion() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % STEPS.length);
    }, 4500);
    return () => clearInterval(id);
  }, [paused]);

  const current = STEPS[activeIndex];

  return (
    <div
      className="grid gap-10 lg:grid-cols-12 lg:items-start"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Left Interactive Step List */}
      <div className="divide-y divide-white/[0.08] border-y border-white/[0.08] lg:col-span-6">
        {STEPS.map((step, index) => {
          const active = index === activeIndex;
          return (
            <button
              key={step.num}
              type="button"
              onClick={() => {
                setPaused(true);
                setActiveIndex(index);
              }}
              className={`flex w-full cursor-pointer items-start gap-4 border-l-2 py-5 pr-3 pl-5 text-left transition-colors ${
                active
                  ? "border-l-[#E86A28] bg-[#101013]"
                  : "border-l-transparent hover:bg-[#101013]/60"
              }`}
            >
              <span
                className={`mt-0.5 font-mono text-xs tabular-nums ${
                  active ? "text-[#E86A28]" : "text-[#6E6B65]"
                }`}
              >
                {step.num}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3
                    className={`font-display text-2xl font-medium transition-colors ${
                      active ? "text-[#F3F1EC]" : "text-[#9E9A93]"
                    }`}
                  >
                    {step.title}
                  </h3>
                  <span className="text-[11px] font-medium text-[#6E6B65]">
                    {step.highlight}
                  </span>
                </div>
                {active && (
                  <motion.p
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, ease: EASE_OUT }}
                    className="mt-2 text-sm leading-relaxed text-[#8F8B84]"
                  >
                    {step.description}
                  </motion.p>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Right Live Animated Stage */}
      <div className="lg:col-span-6">
        <div className="overflow-hidden rounded-[4px] border border-white/[0.1] bg-[#101013]">
          <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
            <div>
              <span className="font-mono text-[10px] tracking-[0.18em] text-[#E86A28] uppercase">
                Step {current.num} Preview
              </span>
              <p className="mt-0.5 text-sm font-medium text-[#F3F1EC]">
                {current.plainTitle}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {STEPS.map((s, i) => (
                <button
                  key={s.num}
                  type="button"
                  aria-label={`Jump to step ${s.num}`}
                  onClick={() => {
                    setPaused(true);
                    setActiveIndex(i);
                  }}
                  className={`h-1.5 cursor-pointer rounded-full transition-all ${
                    i === activeIndex ? "w-5 bg-[#E86A28]" : "w-1.5 bg-white/[0.18]"
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="min-h-[260px] p-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeIndex}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.28, ease: EASE_OUT }}
              >
                {activeIndex === 0 && <StepOneVisual />}
                {activeIndex === 1 && <StepTwoVisual />}
                {activeIndex === 2 && <StepThreeVisual />}
                {activeIndex === 3 && <StepFourVisual />}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
