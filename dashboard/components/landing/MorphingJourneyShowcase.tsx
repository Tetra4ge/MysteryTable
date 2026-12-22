"use client";

import { Component, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { Move3d } from "lucide-react";
import type { JourneyStep } from "@/components/landing/MorphingJourneyScene";
import { useInViewOnce } from "@/components/landing/useInViewOnce";

const MorphingJourneyScene = dynamic(
  () =>
    import("@/components/landing/MorphingJourneyScene").then(
      (mod) => mod.MorphingJourneyScene
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center">
        <div className="flex items-center gap-2 text-xs text-[#6E6B65]">
          <Move3d className="h-4 w-4 animate-pulse text-[#E86A28]" />
          <span>Loading 3D walkthrough...</span>
        </div>
      </div>
    ),
  }
);

const STEP_META: { id: JourneyStep; num: string; label: string; caption: string }[] = [
  { id: 0, num: "01", label: "Invite", caption: "Share one code. Pick Veg or Non-Veg." },
  { id: 1, num: "02", label: "Match", caption: "One 4.2★+ café locked in secret." },
  { id: 2, num: "03", label: "Pay", caption: "Everyone pays ₹299 once — ₹0 left." },
  { id: 3, num: "04", label: "Walk In", caption: "Show one QR at the table." },
];

class JourneyErrorBoundary extends Component<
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

export function MorphingJourneyShowcase() {
  const [step, setStep] = useState<JourneyStep>(0);
  const [paused, setPaused] = useState(false);
  const [webglLost, setWebglLost] = useState(false);
  const { ref: containerRef, hasEntered } = useInViewOnce<HTMLDivElement>();

  useEffect(() => {
    if (paused || !hasEntered) return;
    const id = setInterval(() => {
      setStep((prev) => ((prev + 1) % 4) as JourneyStep);
    }, 4200);
    return () => clearInterval(id);
  }, [paused, hasEntered]);

  const current = STEP_META[step];

  return (
    <div
      ref={containerRef}
      data-testid="morphing-journey-showcase"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="w-full"
    >
      {/* Borderless floating 3D sculpture stage */}
      <div className="relative h-[380px] w-full select-none sm:h-[430px]">
        {webglLost ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-center">
            <p className="font-display text-3xl text-[#F3F1EC]">
              {current.num} · {current.label}
            </p>
            <p className="text-sm text-[#8F8B84]">{current.caption}</p>
          </div>
        ) : (
          <JourneyErrorBoundary
            fallback={
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-center">
                <p className="font-display text-3xl text-[#F3F1EC]">
                  {current.num} · {current.label}
                </p>
                <p className="text-sm text-[#8F8B84]">{current.caption}</p>
              </div>
            }
          >
            <MorphingJourneyScene
              step={step}
              onContextLost={() => setWebglLost(true)}
            />
          </JourneyErrorBoundary>
        )}
      </div>

      {/* Minimal 4-step tab bar + auto-advance hairline + single short line */}
      <div className="mx-auto mt-2 flex max-w-2xl flex-col items-center gap-4">
        <div
          role="tablist"
          aria-label="How MysteryTable works"
          className="flex flex-wrap items-center justify-center gap-2 sm:gap-3"
        >
          {STEP_META.map((item) => {
            const active = item.id === step;
            return (
              <button
                key={item.num}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setPaused(true);
                  setStep(item.id);
                }}
                className={`relative cursor-pointer px-3 py-1.5 text-xs font-medium tracking-wide transition-colors ${
                  active
                    ? "text-[#F3F1EC]"
                    : "text-[#6E6B65] hover:text-[#D6D2CA]"
                }`}
              >
                <span className="mr-1.5 font-mono text-[10px] text-[#E86A28]">
                  {item.num}
                </span>
                {item.label}
                {active && (
                  <>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-0 bottom-0 left-0 h-[2px] bg-white/[0.1]"
                    />
                    <motion.span
                      aria-hidden="true"
                      key={paused ? `paused-${step}` : `playing-${step}`}
                      initial={{ scaleX: paused ? 1 : 0 }}
                      animate={{ scaleX: 1 }}
                      transition={
                        paused
                          ? { duration: 0.2 }
                          : { duration: 4.2, ease: "linear" }
                      }
                      className="pointer-events-none absolute right-0 bottom-0 left-0 h-[2px] origin-left bg-[#E86A28]"
                    />
                  </>
                )}
              </button>
            );
          })}
        </div>

        <p className="text-center text-sm text-[#8F8B84]">
          {current.caption}
          <span className="ml-3 hidden text-xs text-[#5A5752] sm:inline">
            · Drag to rotate · Sample preview
          </span>
        </p>
      </div>
    </div>
  );
}
