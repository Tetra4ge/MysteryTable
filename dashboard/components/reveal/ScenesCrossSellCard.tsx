import type { ScenesEvent } from "@/types/squad";

const LINK_CLASS =
  "inline-flex rounded-[4px] border border-white/[0.16] bg-[#141417] px-3.5 py-2 text-xs font-semibold text-[#F3F1EC] transition hover:border-[#E86A28] hover:text-[#E86A28]";

export function ScenesCrossSellCard({
  event,
  locality,
}: {
  event: ScenesEvent | null | undefined;
  locality: string;
}) {
  // Swiggy often sends an area but no coordinates, so show whichever we have.
  const distance =
    typeof event?.distance_from_cafe_km === "number"
      ? `${event.distance_from_cafe_km.toFixed(1)} km from your cafe`
      : null;

  return (
    <div data-testid="scenes-cross-sell-card" className="space-y-2.5">
      <span className="text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase">
        Swiggy Scenes Pairing · Continue the Evening
      </span>

      {event ? (
        <>
          <p className="font-display text-lg font-medium text-[#F3F1EC]">{event.title}</p>
          <p className="text-xs text-[#8F8B84]">
            {[event.category, distance ?? event.address, event.start_time_display]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <p className="text-xs text-[#8F8B84]">
            {event.venue_name}
            {typeof event.price_inr === "number" ? ` · ₹${event.price_inr} onwards` : ""}
          </p>
        </>
      ) : (
        <p className="text-xs text-[#8F8B84]">
          No event matched your reservation date. Explore gigs and screenings near {locality || "your cafe"}.
        </p>
      )}

      <a
        href={event?.booking_url ?? "https://www.swiggy.com/scenes"}
        target="_blank"
        rel="noopener noreferrer"
        className={LINK_CLASS}
      >
        {event ? "Reserve Squad Spots on Scenes" : "Browse Swiggy Scenes"}
      </a>
    </div>
  );
}
