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
      <div className="flex h-full w-full items-center justify-center bg-[#0A0A0C]">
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
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#0A0A0C] px-6 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/[0.14] bg-[#101013]">
        {mode === "sealed" ? (
          <Lock className="h-5 w-5 text-[#E86A28]" />
        ) : (
          <MapPin className="h-5 w-5 text-[#E86A28]" />
        )}
      </div>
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
    <div
      data-testid="mystery-city-showcase"
      className="overflow-hidden rounded-[4px] border border-white/[0.1] bg-[#0A0A0C]"
    >
      {/* Top Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] bg-[#101013] px-5 py-3.5">
        <div className="flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#F3F1EC]">
            <Move3d className="h-3.5 w-3.5 text-[#E86A28]" />
            Interactive Block Preview
          </span>
          <span className="hidden text-[#5A5752] sm:inline">·</span>
          <span className="hidden text-[11px] text-[#8F8B84] sm:inline">
            Drag to orbit · Hover pins
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Toggle sealed vs revealed city preview"
          className="inline-flex rounded-[4px] border border-white/[0.12] bg-[#0A0A0C] p-0.5 text-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "sealed"}
            onClick={() => {
              setHoveredLandmark(null);
              setMode("sealed");
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] px-3.5 py-1.5 font-medium transition-colors ${
              mode === "sealed"
                ? "bg-[#F3F1EC] text-[#0A0A0C]"
                : "text-[#8F8B84] hover:text-[#F3F1EC]"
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
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] px-3.5 py-1.5 font-medium transition-colors ${
              mode === "revealed"
                ? "bg-[#E86A28] text-[#0A0A0C]"
                : "text-[#8F8B84] hover:text-[#F3F1EC]"
            }`}
          >
            <Unlock className="h-3 w-3" />
            Unlock at T-45
          </button>
        </div>
      </div>

      {/* 3D Canvas Stage */}
      <div className="relative h-[430px] w-full select-none sm:h-[500px]">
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

        {/* Top-left dynamic hover HUD pill (React 19 safe, no portal race) */}
        {hoveredLandmark && (
          <div className="pointer-events-none absolute top-4 left-4 rounded-[4px] border border-[#E86A28]/50 bg-[#0A0A0C]/92 px-3 py-1.5 text-xs font-medium text-[#F3F1EC] backdrop-blur-sm">
            {HOVER_COPY[hoveredLandmark]}
          </div>
        )}

        {/* Subtle bottom-left legend */}
        <div className="pointer-events-none absolute bottom-4 left-4 flex flex-wrap items-center gap-3 rounded-[4px] border border-white/[0.08] bg-[#0A0A0C]/85 px-3 py-1.5 text-[11px] text-[#D6D2CA] backdrop-blur-sm">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#F3F1EC]" />
            Campus Hub
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#E86A28]" />
            {mode === "sealed" ? "~950m Sealed Zone" : "Matched Café & QR"}
          </span>
          {mode === "revealed" && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rotate-45 bg-[#F3F1EC]" />
              Nearby Event
            </span>
          )}
        </div>

        {/* Corner Zoom / Reset Controls (keeps Lenis trackpad scroll free) */}
        <div className="absolute right-4 bottom-4 flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => setZoomCommand("in")}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[4px] border border-white/[0.12] bg-[#0A0A0C]/85 text-[#D6D2CA] backdrop-blur-sm transition hover:border-white/[0.3] hover:text-[#F3F1EC]"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => setZoomCommand("out")}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[4px] border border-white/[0.12] bg-[#0A0A0C]/85 text-[#D6D2CA] backdrop-blur-sm transition hover:border-white/[0.3] hover:text-[#F3F1EC]"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Reset camera view"
            onClick={() => setZoomCommand("reset")}
            className="flex h-8 cursor-pointer items-center gap-1.5 rounded-[4px] border border-white/[0.12] bg-[#0A0A0C]/85 px-2.5 text-[11px] font-medium text-[#D6D2CA] backdrop-blur-sm transition hover:border-white/[0.3] hover:text-[#F3F1EC]"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>
      </div>

      {/* Bottom Plain-English Readout Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] bg-[#101013] px-5 py-3 text-xs text-[#8F8B84]">
        <span>
          {mode === "sealed" ? (
            <>
              <strong className="text-[#F3F1EC]">Before 45 mins:</strong> Your café stays
              hidden under the frosted seal so restaurants can offer up to 50% off quietly.
            </>
          ) : (
            <>
              <strong className="text-[#F3F1EC]">At T-45 mins:</strong> Seal lifts,{" "}
              <span className="text-[#E86A28]">Baci Baci Osteria</span> lights up (1.4 km
              away), and your signed QR pass rises out of the roof.
            </>
          )}
        </span>
        <span className="font-mono text-[11px] text-[#6E6B65] tabular-nums">
          {mode === "sealed" ? "ROOM MYST-4K9P · SEALED" : "4 / 4 PAID · ₹0 DUE AT CAFÉ"}
        </span>
      </div>
    </div>
  );
}
