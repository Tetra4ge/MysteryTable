"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Leaf,
  MapPin,
  PlusCircle,
  Sparkles,
  Users,
  Utensils,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { LoadingPulse } from "@/components/ui/LoadingPulse";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { CAMPUS_HUBS, DEFAULT_CAMPUS_ID, getCampusHub } from "@/lib/campus";
import {
  BUDGET_TIER_OPTIONS,
  VIBE_TAG_OPTIONS,
  getAfternoonSlotOptions,
  mapLobbyRpcError,
} from "@/lib/lobbyHelpers";
import { getSupabaseBrowserClient, isSupabaseBrowserConfigured } from "@/lib/supabaseClient";
import type { BudgetTierInr, DietaryPref, SquadRoom, VibeTag } from "@/types/squad";

export default function LobbyPage() {
  const router = useRouter();
  const { user, studentProfile, loading } = useAuth();

  const slotOptions = useMemo(() => getAfternoonSlotOptions(), []);
  const defaultSlotIso = useMemo(
    () => slotOptions.find((s) => s.time24 === "16:00")?.iso ?? slotOptions[0]?.iso ?? "",
    [slotOptions]
  );

  // Create squad form state
  const [selectedCampusId, setSelectedCampusId] = useState<string | null>(null);
  const campusId = selectedCampusId ?? studentProfile?.campus_id ?? DEFAULT_CAMPUS_ID;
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

    const hub = getCampusHub(campusId);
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
    return (
      <div className="space-y-4">
        <LoadingPulse className="h-24 w-full rounded-[6px]" />
        <LoadingPulse className="h-80 w-full rounded-[6px]" />
      </div>
    );
  }

  const rerollsRemaining = studentProfile?.monthly_rerolls_remaining ?? 1;
  const dinecashBalance = studentProfile?.dinecash_balance_inr ?? 0;

  return (
    <div className="space-y-6" data-testid="lobby-page">
      {/* Top Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-white/[0.09] bg-[#110F14] p-5 sm:p-6">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#F5EFE6] sm:text-4xl">
            MysteryTable Squad Lobby
          </h1>
          <p className="text-xs text-[#A89F94] sm:text-sm">
            Passes lock at T-45 mins. Use your free monthly Re-Roll anytime before reveal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            data-testid="reroll-token-badge"
            className="flex items-center gap-2 rounded-[4px] border border-[#FC8019]/30 bg-[#FC8019]/10 px-3.5 py-2"
          >
            <Sparkles className="h-4 w-4 text-[#FC8019]" />
            <div className="leading-tight">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#A89F94]">
                Re-Roll Tokens
              </div>
              <div className="text-xs font-bold text-[#FC8019]">
                {rerollsRemaining} / 1 Free This Month
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-[4px] border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2">
            <Wallet className="h-4 w-4 text-emerald-400" />
            <div className="leading-tight">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#A89F94]">
                Swiggy DineCash
              </div>
              <div className="text-xs font-bold text-emerald-300">₹{dinecashBalance}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Two-Panel Action Layout */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Create Squad Room (2 cols) */}
        <section className="rounded-[6px] border border-white/[0.09] bg-[#110F14] p-6 lg:col-span-2">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PlusCircle className="h-5 w-5 text-[#FC8019]" />
              <h2 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                Create a Squad Room
              </h2>
            </div>
            <span className="rounded-[4px] border border-white/[0.08] bg-[#09080B] px-2.5 py-1 text-[11px] font-medium text-[#A89F94]">
              2:30 PM – 6:30 PM Yield Window
            </span>
          </div>

          {createError && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-[4px] border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{createError}</span>
            </div>
          )}

          <form
            onSubmit={handleCreateRoom}
            data-testid="create-squad-form"
            className="space-y-5"
          >
            {/* Campus & Slot */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="create-campus"
                  className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A89F94]"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#FC8019]" />
                  Campus Hub
                </label>
                <select
                  id="create-campus"
                  value={campusId}
                  onChange={(e) => setSelectedCampusId(e.target.value)}
                  className="w-full rounded-[4px] border border-white/[0.1] bg-[#09080B] px-3 py-2.5 text-sm text-[#F5EFE6] focus:border-[#E5C185]/60 focus:outline-none"
                >
                  {CAMPUS_HUBS.map((hub) => (
                    <option key={hub.campusId} value={hub.campusId}>
                      {hub.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="create-slot"
                  className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A89F94]"
                >
                  <Clock className="h-3.5 w-3.5 text-[#FC8019]" />
                  Afternoon Yield Slot
                </label>
                <select
                  id="create-slot"
                  data-testid="slot-select"
                  value={slotTimeIso}
                  onChange={(e) => setSlotTimeIso(e.target.value)}
                  className="w-full rounded-[4px] border border-white/[0.1] bg-[#09080B] px-3 py-2.5 text-sm text-[#F5EFE6] focus:border-[#E5C185]/60 focus:outline-none"
                >
                  {slotOptions.map((slot) => (
                    <option key={slot.time24} value={slot.iso}>
                      {slot.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Squad Size */}
            <div className="space-y-2">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A89F94]">
                <Users className="h-3.5 w-3.5 text-[#FC8019]" />
                Squad Size (2–8 Students)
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
                      className={`cursor-pointer rounded-[4px] border py-2 text-sm font-bold transition ${
                        active
                          ? "border-[#FC8019] bg-[#FC8019]/15 text-[#FC8019]"
                          : "border-white/[0.09] bg-[#09080B] text-[#D7CFC5] hover:border-white/[0.2]"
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
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A89F94]">
                <Utensils className="h-3.5 w-3.5 text-[#FC8019]" />
                All-Inclusive Per-Head Tier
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
                      className={`cursor-pointer rounded-[4px] border p-3.5 text-left transition ${
                        active
                          ? "border-[#E5C185]/70 bg-[#FC8019]/10 shadow-sm shadow-[#FC8019]/15"
                          : "border-white/[0.09] bg-[#09080B] hover:border-white/[0.2]"
                      }`}
                    >
                      <div className="flex items-baseline justify-between">
                        <span className="font-display text-2xl font-semibold text-[#F5EFE6]">
                          ₹{option.tier}
                        </span>
                        <span className="text-[11px] font-semibold text-[#E5C185]">
                          {option.title}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-[#A89F94]">
                        {option.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Initial Vibe & Dietary */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A89F94]">
                  Initial Vibe Tag
                </span>
                <div className="flex flex-wrap gap-2">
                  {VIBE_TAG_OPTIONS.map((vibe) => {
                    const active = vibeTag === vibe;
                    return (
                      <button
                        key={vibe}
                        type="button"
                        data-testid={`create-vibe-${vibe}`}
                        onClick={() => setVibeTag(vibe)}
                        className={`cursor-pointer rounded-[4px] border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? "border-[#FC8019] bg-[#FC8019]/15 text-[#FC8019]"
                            : "border-white/[0.09] bg-[#09080B] text-[#D7CFC5] hover:border-white/[0.2]"
                        }`}
                      >
                        {vibe}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A89F94]">
                  <Leaf className="h-3.5 w-3.5 text-emerald-400" />
                  My Dietary Preference
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(["VEG", "NON_VEG"] as const).map((pref) => {
                    const active = hostDietary === pref;
                    return (
                      <button
                        key={pref}
                        type="button"
                        data-testid={`create-dietary-${pref.toLowerCase()}`}
                        onClick={() => setHostDietary(pref)}
                        className={`cursor-pointer rounded-[4px] border py-2 text-xs font-bold transition ${
                          active
                            ? pref === "VEG"
                              ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                              : "border-[#FC8019] bg-[#FC8019]/15 text-[#FC8019]"
                            : "border-white/[0.09] bg-[#09080B] text-[#D7CFC5]"
                        }`}
                      >
                        {pref === "VEG" ? "Pure Veg" : "Non-Veg"}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              type="submit"
              data-testid="create-squad-submit"
              disabled={creating}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-[4px] bg-[#FC8019] px-5 py-3 text-sm font-semibold text-[#080709] transition hover:bg-[#ff9138] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {creating ? "Creating Squad Room..." : "Launch MysteryTable Room"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </section>

        {/* Right: Join by Code & Active Rooms */}
        <div className="space-y-6">
          <section className="rounded-[6px] border border-white/[0.09] bg-[#110F14] p-6">
            <h2 className="font-display text-2xl font-semibold text-[#F5EFE6]">
              Join by Room Code
            </h2>
            <p className="mt-1 text-xs text-[#A89F94]">
              Got an invite from a friend? Enter the 8-char code below.
            </p>

            {joinError && (
              <div
                role="alert"
                data-testid="join-room-error"
                className="mt-3 flex items-start gap-2 rounded-[4px] border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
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
                className="w-full rounded-[4px] border border-white/[0.1] bg-[#09080B] px-3.5 py-2.5 text-center font-mono text-sm font-bold uppercase tracking-widest text-[#F5EFE6] placeholder:text-[#6E665E] focus:border-[#E5C185]/60 focus:outline-none"
              />

              <div className="grid grid-cols-2 gap-2">
                {(["VEG", "NON_VEG"] as const).map((pref) => (
                  <button
                    key={pref}
                    type="button"
                    onClick={() => setJoinDietary(pref)}
                    className={`cursor-pointer rounded-[4px] border py-1.5 text-xs font-semibold transition ${
                      joinDietary === pref
                        ? pref === "VEG"
                          ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                          : "border-[#FC8019] bg-[#FC8019]/15 text-[#FC8019]"
                        : "border-white/[0.09] bg-[#09080B] text-[#A89F94]"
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
                className="w-full cursor-pointer rounded-[4px] border border-[#FC8019]/60 bg-[#FC8019]/15 px-4 py-2.5 text-xs font-bold text-[#FC8019] transition hover:bg-[#FC8019] hover:text-[#080709] disabled:opacity-60"
              >
                {joining ? "Joining..." : "Join Squad Room"}
              </button>
            </form>
          </section>

          <section className="rounded-[6px] border border-white/[0.09] bg-[#110F14] p-6">
            <h2 className="font-display text-2xl font-semibold text-[#F5EFE6]">
              My Active Rooms
            </h2>
            <div className="mt-3 space-y-2.5">
              {roomsLoading ? (
                <LoadingPulse className="h-16 w-full rounded-[4px]" />
              ) : activeRooms.length === 0 ? (
                <p className="text-xs text-[#6E665E]">
                  No active rooms yet. Create one or join with a friend&apos;s code.
                </p>
              ) : (
                activeRooms.map((room) => (
                  <Link
                    key={room.id}
                    href={`/squad/${room.room_code}`}
                    className="flex items-center justify-between rounded-[4px] border border-white/[0.09] bg-[#09080B] px-3.5 py-2.5 transition hover:border-[#E5C185]/45"
                  >
                    <div>
                      <div className="font-mono text-xs font-bold text-[#F5EFE6]">
                        {room.room_code}
                      </div>
                      <div className="text-[11px] text-[#A89F94]">
                        ₹{room.budget_tier_inr} • {room.squad_size} seats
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
    </div>
  );
}
