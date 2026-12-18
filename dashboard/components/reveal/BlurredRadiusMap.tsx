"use client";

import dynamic from "next/dynamic";
import type { MysteryMapProps } from "./LeafletMapInner";

// Leaflet touches `window` when imported, so it must never run on the server.
const LeafletMapInner = dynamic(() => import("./LeafletMapInner"), {
  ssr: false,
  loading: () => <div className="h-56 w-full animate-pulse rounded-[4px] bg-[#16161A]" />,
});

export function BlurredRadiusMap(props: MysteryMapProps) {
  const venue = props.revealedVenue;

  return (
    <div
      data-testid={venue ? "revealed-pin-map" : "blurred-radius-map"}
      className="space-y-3"
    >
      <div className="relative isolate overflow-hidden rounded-[4px] border border-white/[0.1]">
        <LeafletMapInner {...props} />
        {!venue && (
          <span className="pointer-events-none absolute top-2 right-2 z-[1000] rounded-[4px] bg-[#0A0A0C]/85 px-2.5 py-1 text-[11px] text-[#D6D2CA]">
            Mystery Zone · Exact venue drops at T-45
          </span>
        )}
      </div>

      {venue && (
        <a
          data-testid="directions-link"
          href={`https://www.google.com/maps/dir/?api=1&destination=${venue.lat},${venue.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex rounded-[4px] border border-white/[0.14] px-3.5 py-2 text-xs font-semibold text-[#F3F1EC] hover:border-[#E86A28]"
        >
          Directions in Google Maps
        </a>
      )}
    </div>
  );
}
