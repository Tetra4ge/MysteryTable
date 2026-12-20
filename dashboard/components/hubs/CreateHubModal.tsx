"use client";

import { useState, type FormEvent } from "react";
import { Check, ChevronDown, Copy, LocateFixed, Plus, X } from "lucide-react";
import {
  CITY_CENTER_PRESETS,
  buildHubInviteUrl,
  slugifyCustomHubId,
  type CampusHub,
} from "@/lib/campus";

interface CreateHubModalProps {
  onCreate: (hub: CampusHub) => void;
  onClose: () => void;
}

export function CreateHubModal({ onCreate, onClose }: CreateHubModalProps) {
  const [name, setName] = useState("");
  const [city, setCity] = useState("Coimbatore");
  const [lat, setLat] = useState("11.0168");
  const [lng, setLng] = useState("76.9558");
  const [collegesHint, setCollegesHint] = useState("");
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdHub, setCreatedHub] = useState<CampusHub | null>(null);
  const [copied, setCopied] = useState(false);

  function handleCityChange(nextCity: string) {
    setCity(nextCity);
    const preset = CITY_CENTER_PRESETS.find((c) => c.city === nextCity);
    if (preset) {
      setLat(String(preset.lat));
      setLng(String(preset.lng));
    }
  }

  function handleUseLocation() {
    setError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Geolocation is not supported in this browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(4));
        setLng(pos.coords.longitude.toFixed(4));
        setLocating(false);
      },
      () => {
        setError("Location permission denied. Pick a city preset or enter coordinates.");
        setLocating(false);
      },
      { timeout: 8000 }
    );
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const parsedLat = Number(lat);
    const parsedLng = Number(lng);

    if (trimmedName.length < 3) {
      setError("Enter a campus hub name (at least 3 characters).");
      return;
    }
    if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng)) {
      setError("Enter valid latitude and longitude values.");
      return;
    }

    const hub: CampusHub = {
      campusId: slugifyCustomHubId(trimmedName, city),
      name: trimmedName,
      city: city.trim(),
      lat: parsedLat,
      lng: parsedLng,
      collegesHint: collegesHint.trim() || undefined,
      isCustom: true,
    };

    onCreate(hub);
    setCreatedHub(hub);
  }

  async function handleCopyInvite() {
    if (!createdHub || typeof window === "undefined") return;
    const url = buildHubInviteUrl(createdHub, window.location.origin, "/login");
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Unable to copy automatically — please copy the link below.");
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create Campus Hub"
      data-testid="create-hub-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-[4px] border border-white/[0.12] bg-[#101013] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div>
            <p className="text-[10px] font-medium tracking-[0.2em] text-[#8F8B84] uppercase">
              Any College · Any City
            </p>
            <h2 className="mt-1 font-display text-2xl font-medium text-[#F3F1EC]">
              Create a Campus Hub
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="cursor-pointer rounded-[4px] p-1 text-[#8F8B84] transition hover:bg-white/[0.06] hover:text-[#F3F1EC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {createdHub ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-[4px] border border-emerald-400/30 bg-[#101613] p-4">
              <p className="text-xs font-semibold text-emerald-300">
                Hub created and selected
              </p>
              <p className="mt-1 text-sm font-medium text-[#F3F1EC]">
                {createdHub.name} · {createdHub.city}
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#8F8B84]">
                {createdHub.lat.toFixed(4)}, {createdHub.lng.toFixed(4)}
              </p>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase">
                Shareable Hub Invite Link
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={
                    typeof window !== "undefined"
                      ? buildHubInviteUrl(createdHub, window.location.origin, "/login")
                      : ""
                  }
                  className="w-full rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] px-3 py-2 font-mono text-[11px] text-[#D6D2CA] focus:outline-none"
                />
                <button
                  type="button"
                  data-testid="copy-hub-invite-btn"
                  onClick={() => void handleCopyInvite()}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-[4px] border border-white/[0.16] bg-[#16161A] px-3 py-2 text-xs font-semibold text-[#F3F1EC] transition hover:border-white/[0.35]"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <p className="text-[11px] text-[#6E6B65]">
                Share this link in your college WhatsApp group — classmates will join with your hub pre-selected.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full cursor-pointer rounded-[4px] bg-[#E86A28] px-4 py-2.5 text-sm font-semibold text-[#0A0A0C] transition hover:bg-[#f27a38]"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && (
              <div className="rounded-[4px] border border-rose-400/30 bg-[#171012] p-3 text-xs text-rose-200">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="custom-hub-name"
                className="block text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase"
              >
                Hub / Campus Name
              </label>
              <input
                id="custom-hub-name"
                data-testid="custom-hub-name-input"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. PSG Tech Main Gate"
                className="w-full rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] px-3.5 py-2.5 text-sm text-[#F3F1EC] placeholder:text-[#5A5752] focus:border-white/[0.35] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="custom-hub-city"
                className="block text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase"
              >
                City
              </label>
              <div className="relative">
                <select
                  id="custom-hub-city"
                  data-testid="custom-hub-city-select"
                  value={city}
                  onChange={(e) => handleCityChange(e.target.value)}
                  className="w-full appearance-none rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] py-2.5 pl-3.5 pr-9 text-sm text-[#F3F1EC] focus:border-white/[0.35] focus:outline-none"
                >
                  {CITY_CENTER_PRESETS.map((preset) => (
                    <option key={preset.city} value={preset.city} className="bg-[#0A0A0C]">
                      {preset.city}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8F8B84]" />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase">
                  Area Coordinates
                </span>
                <button
                  type="button"
                  onClick={handleUseLocation}
                  disabled={locating}
                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[#E86A28] hover:text-[#f27a38] disabled:opacity-60"
                >
                  <LocateFixed className="h-3 w-3" />
                  {locating ? "Locating..." : "Use My Location"}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  step="any"
                  aria-label="Latitude"
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  placeholder="Lat"
                  className="w-full rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] px-3 py-2 font-mono text-xs text-[#F3F1EC] focus:border-white/[0.35] focus:outline-none"
                />
                <input
                  type="number"
                  step="any"
                  aria-label="Longitude"
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
                  placeholder="Lng"
                  className="w-full rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] px-3 py-2 font-mono text-xs text-[#F3F1EC] focus:border-white/[0.35] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="custom-hub-hint"
                className="block text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase"
              >
                Nearby Colleges / Landmarks (Optional)
              </label>
              <input
                id="custom-hub-hint"
                type="text"
                value={collegesHint}
                onChange={(e) => setCollegesHint(e.target.value)}
                placeholder="e.g. Avinashi Rd, Hopes, CIT"
                className="w-full rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] px-3.5 py-2 text-sm text-[#F3F1EC] placeholder:text-[#5A5752] focus:border-white/[0.35] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-[4px] border border-white/[0.1] px-4 py-2 text-xs font-medium text-[#8F8B84] transition hover:border-white/[0.25] hover:text-[#F3F1EC]"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="custom-hub-submit"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] bg-[#E86A28] px-4 py-2 text-xs font-semibold text-[#0A0A0C] transition hover:bg-[#f27a38]"
              >
                <Plus className="h-3.5 w-3.5" />
                Create & Select Hub
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
