"use client";

import { Suspense, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowRight, Check, ChevronDown, Plus, Share2 } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { CreateHubModal } from "@/components/hubs/CreateHubModal";
import { LoadingPulse } from "@/components/ui/LoadingPulse";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  DEFAULT_CAMPUS_ID,
  buildHubInviteUrl,
  getAllCampusHubs,
  getCampusHub,
  groupHubsByCity,
  loadCustomHubs,
  parseHubFromSearchParams,
  saveCustomHub,
  type CampusHub,
} from "@/lib/campus";
import {
  BUDGET_TIER_OPTIONS,
  VIBE_TAG_OPTIONS,
  getAfternoonSlotOptions,
  mapLobbyRpcError,
} from "@/lib/lobbyHelpers";
import { getSupabaseBrowserClient, isSupabaseBrowserConfigured } from "@/lib/supabaseClient";
import type { BudgetTierInr, DietaryPref, SquadRoom, VibeTag } from "@/types/squad";

function LobbySkeleton() {
  return (
    <div className="space-y-4">
      <LoadingPulse className="h-24 w-full rounded-[4px]" />
      <LoadingPulse className="h-80 w-full rounded-[4px]" />
    </div>
  );
}

function LobbyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, studentProfile, loading } = useAuth();

  const slotOptions = useMemo(() => getAfternoonSlotOptions(), []);
  const defaultSlotIso = useMemo(
    () => slotOptions.find((s) => s.time24 === "16:00")?.iso ?? slotOptions[0]?.iso ?? "",
    [slotOptions]
  );

  // Create squad form state
  const [customHubs, setCustomHubs] = useState<CampusHub[]>([]);
  const [selectedCampusId, setSelectedCampusId] = useState<string | null>(null);
  const [showCreateHub, setShowCreateHub] = useState(false);
  const [hubInviteCopied, setHubInviteCopied] = useState(false);
  const sharedHub = useMemo(() => parseHubFromSearchParams(searchParams), [searchParams]);
  const campusId =
    selectedCampusId ?? sharedHub?.campusId ?? studentProfile?.campus_id ?? DEFAULT_CAMPUS_ID;

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      let loaded = loadCustomHubs();
      if (sharedHub?.isCustom) {
        loaded = saveCustomHub(sharedHub);
      }
      setCustomHubs(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [sharedHub]);

  const hubGroups = useMemo(
    () => groupHubsByCity(getAllCampusHubs(customHubs)),
    [customHubs]
  );
  const [squadSize, setSquadSize] = useState<number>(4);
  const [budgetTier, setBudgetTier] = useState<BudgetTierInr>(199);
  const [slotTimeIso, setSlotTimeIso] = useState<string>(defaultSlotIso);
  const [vibeTag, setVibeTag] = useState<VibeTag>("Chill Aesthetic Cafe");
  const [hostDietary, setHostDietary] = useState<DietaryPref>("VEG");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Join by code state
  const [joinCode, setJoinCode] = useState("");
  const [joinDietary, setJoinDietary] = useState<DietaryPref>("VEG");
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  // Active rooms
  const [activeRooms, setActiveRooms] = useState<SquadRoom[]>([]);
  const [roomsLoadedForUserId, setRoomsLoadedForUserId] = useState<string | null>(null);
  const canQueryRooms = Boolean(user && isSupabaseBrowserConfigured());
  const roomsLoading = canQueryRooms && roomsLoadedForUserId !== user?.id;

  useEffect(() => {
    if (!user || !isSupabaseBrowserConfigured()) {
      return;
    }

    let cancelled = false;
    const supabase = getSupabaseBrowserClient();

    const loadRooms = async () => {
      try {
        const { data } = await supabase
          .from("squad_rooms")
          .select("*")
          .neq("status", "CANCELLED_DINECASH")
          .order("created_at", { ascending: false })
          .limit(6);

        if (!cancelled && Array.isArray(data)) {
          setActiveRooms(data as SquadRoom[]);
        }
      } finally {
        if (!cancelled) {
          setRoomsLoadedForUserId(user.id);
        }
      }
    };

    void loadRooms();
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function handleCreateRoom(event: FormEvent) {
    event.preventDefault();
    setCreateError(null);

    if (!isSupabaseBrowserConfigured()) {
      setCreateError("Supabase is not configured.");
      return;
    }

    const hub = getCampusHub(campusId, customHubs);
    setCreating(true);

    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase.rpc("create_squad_room", {
        p_campus_id: hub.campusId,
        p_campus_lat: hub.lat,
        p_campus_lng: hub.lng,
        p_squad_size: squadSize,
        p_budget_tier_inr: budgetTier,
        p_vibe_tag: vibeTag,
        p_slot_time: slotTimeIso,
        p_dietary_pref: hostDietary,
      });

      if (error) {
        setCreateError(mapLobbyRpcError(error.message));
        return;
      }

      const room = data as SquadRoom | null;
      if (!room?.room_code) {
        setCreateError("Room was created without a valid room code.");
        return;
      }

      router.push(`/squad/${room.room_code}`);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Failed to create squad room.");
    } finally {
      setCreating(false);
    }
  }

  async function handleJoinRoom(event: FormEvent) {
    event.preventDefault();
    setJoinError(null);

    const normalizedCode = joinCode.trim().toUpperCase();
    if (!normalizedCode) {
      setJoinError("Enter an 8-character room code like MYST-4K9P.");
      return;
    }

    if (!isSupabaseBrowserConfigured()) {
      setJoinError("Supabase is not configured.");
      return;
    }

    setJoining(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase.rpc("join_squad_room", {
        p_room_code: normalizedCode,
        p_dietary_pref: joinDietary,
      });

      if (error) {
        setJoinError(mapLobbyRpcError(error.message));
        return;
      }

      const room = data as SquadRoom | null;
      router.push(`/squad/${room?.room_code ?? normalizedCode}`);
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : "Failed to join squad room.");
    } finally {
      setJoining(false);
    }
  }

  if (loading) {
    return <LobbySkeleton />;
  }

  const rerollsRemaining = studentProfile?.monthly_rerolls_remaining ?? 1;
  const dinecashBalance = studentProfile?.dinecash_balance_inr ?? 0;

  return (
    <div className="space-y-8" data-testid="lobby-page">
      {/* Top Editorial Header Strip */}
      <div className="flex flex-wrap items-start justify-between gap-6 border-b border-white/[0.08] pb-6 sm:items-center">
        <div className="space-y-1.5">
          <p className="text-[10px] font-medium tracking-[0.22em] text-[#8F8B84] uppercase">
            Squad Concierge
          </p>
          <h1 className="font-display text-3xl font-normal tracking-[-0.025em] text-[#F3F1EC] sm:text-4xl">
            MysteryTable Squad Lobby
          </h1>
          <p className="text-xs text-[#8F8B84] sm:text-sm">
            Passes lock 45 minutes prior to seating. Complimentary monthly Re-Roll available pre-reveal.
          </p>
        </div>

        <div className="flex items-center divide-x divide-white/[0.08] rounded-[4px] border border-white/[0.09] bg-[#101013]">
          <div data-testid="reroll-token-badge" className="px-4 py-2.5">
            <div className="text-[10px] font-medium tracking-[0.16em] text-[#6E6B65] uppercase">
              Re-Roll Tokens
            </div>
            <div className="mt-0.5 text-xs font-semibold text-[#F3F1EC] tabular-nums">
              {rerollsRemaining} / 1 Free Monthly
            </div>
          </div>

          <div className="px-4 py-2.5">
            <div className="text-[10px] font-medium tracking-[0.16em] text-[#6E6B65] uppercase">
              Swiggy DineCash
            </div>
            <div className="mt-0.5 text-xs font-semibold text-[#F3F1EC] tabular-nums">
              ₹{dinecashBalance}
            </div>
          </div>
        </div>
      </div>

      {/* Main Two-Panel Editorial Layout */}
      <div className="grid gap-8 lg:grid-cols-3">
        {/* Left: Create Squad Room (2 cols) */}
        <section className="rounded-[4px] border border-white/[0.09] bg-[#101013] p-6 sm:p-7 lg:col-span-2">
          <div className="mb-6 flex items-baseline justify-between border-b border-white/[0.08] pb-4">
            <h2 className="font-display text-2xl font-medium text-[#F3F1EC]">
              Create a Squad Room
            </h2>
            <span className="font-mono text-[11px] text-[#8F8B84] tabular-nums">
              14:30 – 18:30 WINDOW
            </span>
          </div>

          {createError && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2 rounded-[4px] border border-rose-400/30 bg-[#171012] p-3 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{createError}</span>
            </div>
          )}

          <form
            onSubmit={handleCreateRoom}
            data-testid="create-squad-form"
            className="space-y-6"
          >
            {/* Campus & Slot */}
            <div className="grid gap-6 sm:grid-cols-2">
              <div className="space-y-2">
                <div className="flex min-h-[20px] items-center justify-between gap-2">
                  <label
                    htmlFor="create-campus"
                    className="block whitespace-nowrap text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase"
                  >
                    Campus Hub
                  </label>
                  <div className="flex shrink-0 items-center gap-3">
                    <button
                      type="button"
                      data-testid="lobby-invite-hub-btn"
                      onClick={async () => {
                        const hub = getCampusHub(campusId, customHubs);
                        const url = buildHubInviteUrl(hub, window.location.origin, "/login");
                        try {
                          await navigator.clipboard.writeText(url);
                          setHubInviteCopied(true);
                          setTimeout(() => setHubInviteCopied(false), 2000);
                        } catch {
                          setCreateError("Unable to copy hub invite link.");
                        }
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap text-[11px] font-medium text-[#A8A49C] transition hover:text-[#F3F1EC]"
                    >
                      {hubInviteCopied ? (
                        <Check className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Share2 className="h-3 w-3" />
                      )}
                      {hubInviteCopied ? "Copied" : "Invite"}
                    </button>
                    <button
                      type="button"
                      data-testid="lobby-create-hub-btn"
                      onClick={() => setShowCreateHub(true)}
                      className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap text-[11px] font-medium text-[#E86A28] transition hover:text-[#f27a38]"
                    >
                      <Plus className="h-3 w-3" />
                      Create Hub
                    </button>
                  </div>
                </div>
                <div className="relative">
                  <select
                    id="create-campus"
                    data-testid="lobby-campus-select"
                    value={campusId}
                    onChange={(e) => setSelectedCampusId(e.target.value)}
                    className="w-full appearance-none rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] py-2.5 pl-3.5 pr-9 text-sm text-[#F3F1EC] focus:border-white/[0.35] focus:outline-none"
                  >
                    {hubGroups.map((group) => (
                      <optgroup
                        key={group.city}
                        label={group.city}
                        className="bg-[#0A0A0C] text-[#8F8B84]"
                      >
                        {group.hubs.map((hub) => (
                          <option
                            key={hub.campusId}
                            value={hub.campusId}
                            className="bg-[#0A0A0C] text-[#F3F1EC]"
                          >
                            {hub.name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8F8B84]" />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex min-h-[20px] items-center justify-between gap-2">
                  <label
                    htmlFor="create-slot"
                    className="block whitespace-nowrap text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase"
                  >
                    Afternoon Seating
                  </label>
                </div>
                <div className="relative">
                  <select
                    id="create-slot"
                    data-testid="slot-select"
                    value={slotTimeIso}
                    onChange={(e) => setSlotTimeIso(e.target.value)}
                    className="w-full appearance-none rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] py-2.5 pl-3.5 pr-9 text-sm text-[#F3F1EC] focus:border-white/[0.35] focus:outline-none"
                  >
                    {slotOptions.map((slot) => (
                      <option key={slot.time24} value={slot.iso} className="bg-[#0A0A0C]">
                        {slot.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8F8B84]" />
                </div>
              </div>
            </div>

            {/* Squad Size */}
            <div className="space-y-2">
              <span className="block text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase">
                Squad Size · 2 to 8 Guests
              </span>
              <div className="grid grid-cols-7 gap-2">
                {[2, 3, 4, 5, 6, 7, 8].map((size) => {
                  const active = squadSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      data-testid={`squad-size-${size}`}
                      onClick={() => setSquadSize(size)}
                      className={`cursor-pointer rounded-[4px] border py-2 text-sm font-medium tabular-nums transition-colors ${
                        active
                          ? "border-[#F3F1EC] bg-[#F3F1EC] text-[#0A0A0C]"
                          : "border-white/[0.1] bg-[#0A0A0C] text-[#9E9A93] hover:border-white/[0.25] hover:text-[#F3F1EC]"
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Budget Tiers */}
            <div className="space-y-2">
              <span className="block text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase">
                All-Inclusive Per-Head Tariff
              </span>
              <div className="grid gap-3 sm:grid-cols-3">
                {BUDGET_TIER_OPTIONS.map((option) => {
                  const active = budgetTier === option.tier;
                  return (
                    <button
                      key={option.tier}
                      type="button"
                      data-testid={`budget-tier-${option.tier}`}
                      onClick={() => setBudgetTier(option.tier)}
                      className={`flex h-full cursor-pointer flex-col justify-between gap-2 rounded-[4px] border p-4 text-left transition-colors ${
                        active
                          ? "border-[#F3F1EC] bg-[#F3F1EC] text-[#0A0A0C]"
                          : "border-white/[0.1] bg-[#0A0A0C] text-[#F3F1EC] hover:border-white/[0.25]"
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xl font-semibold tabular-nums">
                          ₹{option.tier}
                        </span>
                        <span
                          className={`text-[11px] font-medium ${
                            active ? "text-[#0A0A0C]/75" : "text-[#E86A28]"
                          }`}
                        >
                          {option.title}
                        </span>
                      </div>
                      <p
                        className={`text-[11px] leading-snug ${
                          active ? "text-[#0A0A0C]/75" : "text-[#8F8B84]"
                        }`}
                      >
                        {option.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Initial Vibe */}
            <div className="space-y-2">
              <span className="block text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase">
                Initial Atmosphere
              </span>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {VIBE_TAG_OPTIONS.map((vibe) => {
                  const active = vibeTag === vibe;
                  return (
                    <button
                      key={vibe}
                      type="button"
                      data-testid={`create-vibe-${vibe}`}
                      onClick={() => setVibeTag(vibe)}
                      className={`cursor-pointer rounded-[4px] border px-3 py-2 text-center text-xs font-medium transition-colors ${
                        active
                          ? "border-[#F3F1EC] bg-[#F3F1EC] text-[#0A0A0C]"
                          : "border-white/[0.1] bg-[#0A0A0C] text-[#9E9A93] hover:border-white/[0.25] hover:text-[#F3F1EC]"
                      }`}
                    >
                      {vibe}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* My Dietary Preference */}
            <div className="space-y-2">
              <span className="block text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase">
                My Dietary Preference
              </span>
              <div className="grid grid-cols-2 gap-3">
                {(["VEG", "NON_VEG"] as const).map((pref) => {
                  const active = hostDietary === pref;
                  return (
                    <button
                      key={pref}
                      type="button"
                      data-testid={`create-dietary-${pref.toLowerCase()}`}
                      onClick={() => setHostDietary(pref)}
                      className={`cursor-pointer rounded-[4px] border py-2 text-xs font-semibold transition-colors ${
                        active
                          ? "border-[#F3F1EC] bg-[#F3F1EC] text-[#0A0A0C]"
                          : "border-white/[0.1] bg-[#0A0A0C] text-[#9E9A93] hover:border-white/[0.25] hover:text-[#F3F1EC]"
                      }`}
                    >
                      {pref === "VEG" ? "Pure Veg" : "Non-Veg"}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              data-testid="create-squad-submit"
              disabled={creating}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-[4px] bg-[#E86A28] px-5 py-3 text-sm font-semibold text-[#0A0A0C] transition hover:bg-[#f27a38] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {creating ? "Creating Squad Room..." : "Launch MysteryTable Room"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </section>

        {/* Right: Join by Code & Active Rooms */}
        <div className="space-y-6">
          <section className="rounded-[4px] border border-white/[0.09] bg-[#101013] p-6">
            <h2 className="font-display text-2xl font-medium text-[#F3F1EC]">
              Join by Room Code
            </h2>
            <p className="mt-1 text-xs text-[#8F8B84]">
              Enter the 8-character invite code shared by your squad mate.
            </p>

            {joinError && (
              <div
                role="alert"
                data-testid="join-room-error"
                className="mt-3 flex items-start gap-2 rounded-[4px] border border-rose-400/30 bg-[#171012] p-3 text-xs text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{joinError}</span>
              </div>
            )}

            <form
              onSubmit={handleJoinRoom}
              data-testid="join-room-form"
              className="mt-4 space-y-3"
            >
              <input
                type="text"
                data-testid="join-room-code-input"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="MYST-4K9P"
                maxLength={12}
                className="w-full rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] px-3.5 py-2.5 text-center font-mono text-sm font-semibold uppercase tracking-widest text-[#F3F1EC] placeholder:text-[#5A5752] focus:border-white/[0.35] focus:outline-none"
              />

              <div className="grid grid-cols-2 gap-3">
                {(["VEG", "NON_VEG"] as const).map((pref) => (
                  <button
                    key={pref}
                    type="button"
                    onClick={() => setJoinDietary(pref)}
                    className={`cursor-pointer rounded-[4px] border py-2 text-xs font-medium transition-colors ${
                      joinDietary === pref
                        ? "border-[#F3F1EC] bg-[#F3F1EC] text-[#0A0A0C]"
                        : "border-white/[0.1] bg-[#0A0A0C] text-[#9E9A93] hover:border-white/[0.25]"
                    }`}
                  >
                    {pref === "VEG" ? "Veg" : "Non-Veg"}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                data-testid="join-room-submit"
                disabled={joining}
                className="w-full cursor-pointer rounded-[4px] border border-white/[0.16] bg-[#16161A] px-4 py-2.5 text-xs font-semibold text-[#F3F1EC] transition hover:border-white/[0.35] disabled:opacity-60"
              >
                {joining ? "Joining..." : "Join Squad Room"}
              </button>
            </form>
          </section>

          <section className="rounded-[4px] border border-white/[0.09] bg-[#101013] p-6">
            <h2 className="font-display text-2xl font-medium text-[#F3F1EC]">
              My Active Rooms
            </h2>
            <div className="mt-4 divide-y divide-white/[0.07] border-t border-white/[0.07]">
              {roomsLoading ? (
                <div className="pt-3">
                  <LoadingPulse className="h-16 w-full rounded-[4px]" />
                </div>
              ) : activeRooms.length === 0 ? (
                <p className="pt-4 text-xs text-[#6E6B65]">
                  No active rooms yet. Create one or join with a friend&apos;s code.
                </p>
              ) : (
                activeRooms.map((room) => (
                  <Link
                    key={room.id}
                    href={`/squad/${room.room_code}`}
                    className="flex items-center justify-between py-3 transition hover:opacity-80"
                  >
                    <div>
                      <div className="font-mono text-xs font-semibold text-[#F3F1EC]">
                        {room.room_code}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#8F8B84] tabular-nums">
                        ₹{room.budget_tier_inr} · {room.squad_size} seats
                      </div>
                    </div>
                    <StatusBadge variant={room.status === "LOBBY_OPEN" ? "healthy" : "neutral"}>
                      {room.status}
                    </StatusBadge>
                  </Link>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      {showCreateHub && (
        <CreateHubModal
          onCreate={(hub) => {
            const next = saveCustomHub(hub);
            setCustomHubs(next);
            setSelectedCampusId(hub.campusId);
          }}
          onClose={() => setShowCreateHub(false)}
        />
      )}
    </div>
  );
}

export default function LobbyPage() {
  // Slot options depend on the current time, which cannot be prerendered.
  return (
    <Suspense fallback={<LobbySkeleton />}>
      <LobbyContent />
    </Suspense>
  );
}
