"use client";

import { Component, useCallback, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { Lock, MapPin, Minus, Move3d, Plus, RotateCcw, Unlock } from "lucide-react";
import type { CityPreviewMode, LandmarkId } from "@/components/landing/MysteryCityScene";

const MysteryCityScene = dynamic(
  () =>
    import("@/components/landing/MysteryCityScene").then((mod) => mod.MysteryCityScene),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center">
        <div className="flex items-center gap-2.5 text-xs text-[#6E6B65]">
          <Move3d className="h-4 w-4 animate-pulse text-[#E86A28]" />
          <span>Loading 3D city model...</span>
        </div>
      </div>
    ),
  }
);

const HOVER_COPY: Record<Exclude<LandmarkId, null>, string> = {
  campus: "Campus Hub · Koramangala",
  cafe: "Baci Baci Osteria · 4.6★ · ₹299 Paid",
  seal: "~950m sealed zone · exact café hidden until T-45",
  route: "1.4 km from campus · ~6 min ride",
  scenes: "Nearby Event · Acoustic Vinyl Night · 600m walk",
};

class SceneErrorBoundary extends Component<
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

function StaticCityFallback({ mode }: { mode: CityPreviewMode }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
      {mode === "sealed" ? (
        <Lock className="h-5 w-5 text-[#E86A28]" />
      ) : (
        <MapPin className="h-5 w-5 text-[#E86A28]" />
      )}
      <p className="font-display text-2xl text-[#F3F1EC]">
        {mode === "sealed"
          ? "Exact café hidden inside ~950m zone"
          : "Baci Baci Osteria · 1.4 km from Campus"}
      </p>
      <p className="max-w-sm text-xs text-[#8F8B84]">
        {mode === "sealed"
          ? "Switch to Unlock at T-45 to reveal the route arc, café rooftop, and check-in QR."
          : "Prepaid ₹299 all-inclusive · ₹0 left to pay at the table."}
      </p>
    </div>
  );
}

export function MysteryCityShowcase() {
  const [mode, setMode] = useState<CityPreviewMode>("sealed");
  const [hoveredLandmark, setHoveredLandmark] = useState<LandmarkId>(null);
  const [zoomCommand, setZoomCommand] = useState<"in" | "out" | "reset" | null>(null);
  const [webglLost, setWebglLost] = useState(false);

  const handleZoomHandled = useCallback(() => {
    setZoomCommand(null);
  }, []);

  return (
    <div data-testid="mystery-city-showcase" className="w-full">
      {/* Borderless floating 3D architectural stage */}
      <div className="relative h-[450px] w-full select-none sm:h-[520px]">
        {webglLost ? (
          <StaticCityFallback mode={mode} />
        ) : (
          <SceneErrorBoundary fallback={<StaticCityFallback mode={mode} />}>
            <MysteryCityScene
              mode={mode}
              zoomCommand={zoomCommand}
              onZoomHandled={handleZoomHandled}
              onHoverLandmark={setHoveredLandmark}
              onContextLost={() => setWebglLost(true)}
            />
          </SceneErrorBoundary>
        )}

        {/* Dynamic pin hover readout (floating hairline caption, zero box clutter) */}
        {hoveredLandmark && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 border-b border-[#E86A28] bg-[#0A0A0C]/75 px-3 py-1 text-xs font-medium tracking-wide text-[#F3F1EC] backdrop-blur-sm">
            {HOVER_COPY[hoveredLandmark]}
          </div>
        )}
      </div>

      {/* Minimal borderless control strip below the sculpture */}
      <div className="mx-auto mt-2 flex max-w-4xl flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-4">
          {/* Underline mode switch */}
          <div
            role="tablist"
            aria-label="Toggle sealed vs revealed city preview"
            className="flex items-center gap-5 text-xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "sealed"}
              onClick={() => {
                setHoveredLandmark(null);
                setMode("sealed");
              }}
              className={`inline-flex cursor-pointer items-center gap-1.5 border-b-2 pb-1.5 font-medium transition-colors ${
                mode === "sealed"
                  ? "border-[#F3F1EC] text-[#F3F1EC]"
                  : "border-transparent text-[#6E6B65] hover:text-[#D6D2CA]"
              }`}
            >
              <Lock className="h-3 w-3" />
              Before T-45
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={mode === "revealed"}
              onClick={() => {
                setHoveredLandmark(null);
                setMode("revealed");
              }}
              className={`inline-flex cursor-pointer items-center gap-1.5 border-b-2 pb-1.5 font-medium transition-colors ${
                mode === "revealed"
                  ? "border-[#E86A28] text-[#F3F1EC]"
                  : "border-transparent text-[#6E6B65] hover:text-[#D6D2CA]"
              }`}
            >
              <Unlock className="h-3 w-3 text-[#E86A28]" />
              Unlock at T-45
            </button>
          </div>

          {/* Flat legend dots */}
          <div className="hidden flex-wrap items-center gap-4 text-[11px] text-[#8F8B84] md:flex">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F3F1EC]" />
              Campus Hub
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#E86A28]" />
              {mode === "sealed" ? "~950m Sealed Zone" : "Matched Café & QR"}
            </span>
            {mode === "revealed" && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rotate-45 bg-[#F3F1EC]" />
                Nearby Event
              </span>
            )}
          </div>

          {/* Borderless camera controls */}
          <div className="flex items-center gap-1 text-[#8F8B84]">
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => setZoomCommand("in")}
              className="flex h-7 w-7 cursor-pointer items-center justify-center transition-colors hover:text-[#F3F1EC]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => setZoomCommand("out")}
              className="flex h-7 w-7 cursor-pointer items-center justify-center transition-colors hover:text-[#F3F1EC]"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Reset camera view"
              onClick={() => setZoomCommand("reset")}
              className="ml-1 inline-flex h-7 cursor-pointer items-center gap-1.5 px-1.5 text-[11px] font-medium transition-colors hover:text-[#F3F1EC]"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>
        </div>

        {/* Concise caption + status */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8F8B84]">
          <span>
            {mode === "sealed" ? (
              <>
                Exact café hidden under the frosted seal until{" "}
                <span className="text-[#F3F1EC]">45 mins before dining</span>.
              </>
            ) : (
              <>
                <span className="text-[#E86A28]">Baci Baci Osteria</span> lights up (1.4
                km away) with your signed QR pass ready.
              </>
            )}
          </span>
          <span className="font-mono text-[10px] tracking-[0.14em] text-[#5A5752] uppercase tabular-nums">
            {mode === "sealed"
              ? "MYST-4K9P · Sealed · Sample preview"
              : "4/4 Paid · ₹0 Due · Sample preview"}
          </span>
        </div>
      </div>
    </div>
  );
}
