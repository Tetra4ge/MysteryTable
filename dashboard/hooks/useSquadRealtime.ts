"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ApiError,
  fetchSquadState,
  triggerYieldMatch,
  type MatchRetryOptions,
} from "@/lib/apiClient";
import { computeSquadTallies, mapLobbyRpcError } from "@/lib/lobbyHelpers";
import { getSupabaseBrowserClient, isSupabaseBrowserConfigured } from "@/lib/supabaseClient";
import type {
  DietaryPref,
  MysteryClues,
  PresenceUser,
  SquadMemberView,
  SquadRoom,
  SquadRoomView,
  SquadStateOut,
  StudentProfile,
  VibeTag,
} from "@/types/squad";

interface RawMemberRow {
  id: string;
  room_id: string;
  user_id: string;
  dietary_pref: DietaryPref;
  vibe_vote: VibeTag | null;
  payment_status: "PENDING" | "PAID" | "REFUNDED";
  paid_amount_inr: number;
  paid_at: string | null;
  created_at: string;
  student_profiles?: { display_name?: string } | Array<{ display_name?: string }> | null;
}

export interface UseSquadRealtimeOptions {
  onMatchReady?: (payload: Record<string, unknown>) => void;
  onPassRevealed?: (payload: Record<string, unknown>) => void;
  onPaymentUpdated?: (payload: Record<string, unknown>) => void;
  onMatchRerolled?: (payload: Record<string, unknown>) => void;
}

export interface UseSquadRealtimeResult {
  room: SquadRoomView | null;
  squadState: SquadStateOut | null;
  mysteryMatch: MysteryClues | null;
  revealedPass: SquadStateOut["revealed_pass"];
  vibeCounts: Record<VibeTag, number>;
  onlineUserIds: Set<string>;
  loading: boolean;
  needsJoin: boolean;
  error: string | null;
  mutating: boolean;
  matchLoading: boolean;
  matchError: string | null;
  matchSuggestions: string[];
  refresh: () => Promise<void>;
  joinCurrentRoom: (dietaryPref: DietaryPref) => Promise<boolean>;
  updateDietaryPref: (dietaryPref: DietaryPref) => Promise<void>;
  updateVibeVote: (vibeVote: VibeTag) => Promise<void>;
  triggerMatch: (options?: MatchRetryOptions) => Promise<SquadStateOut | null>;
}

function extractDisplayName(row: RawMemberRow): string {
  const rel = row.student_profiles;
  if (Array.isArray(rel)) {
    return rel[0]?.display_name || "Campus Student";
  }
  if (rel && typeof rel === "object" && rel.display_name) {
    return rel.display_name;
  }
  return "Campus Student";
}

export function useSquadRealtime(
  roomCode: string,
  currentUser: StudentProfile | null,
  options: UseSquadRealtimeOptions = {}
): UseSquadRealtimeResult {
  const normalizedCode = roomCode.trim().toUpperCase();
  const [rawRoom, setRawRoom] = useState<SquadRoom | null>(null);
  const [rawMembers, setRawMembers] = useState<SquadMemberView[]>([]);
  const [squadState, setSquadState] = useState<SquadStateOut | null>(null);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState<boolean>(() =>
    Boolean(normalizedCode && isSupabaseBrowserConfigured())
  );
  const [needsJoin, setNeedsJoin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mutating, setMutating] = useState(false);
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [matchSuggestions, setMatchSuggestions] = useState<string[]>([]);

  const onMatchReadyRef = useRef(options.onMatchReady);
  const onPassRevealedRef = useRef(options.onPassRevealed);
  const onPaymentUpdatedRef = useRef(options.onPaymentUpdated);
  const onMatchRerolledRef = useRef(options.onMatchRerolled);

  useEffect(() => {
    onMatchReadyRef.current = options.onMatchReady;
    onPassRevealedRef.current = options.onPassRevealed;
    onPaymentUpdatedRef.current = options.onPaymentUpdated;
    onMatchRerolledRef.current = options.onMatchRerolled;
  });

  const hydrateRoom = useCallback(async () => {
    if (!normalizedCode || !isSupabaseBrowserConfigured()) {
      setLoading(false);
      return;
    }

    try {
      const supabase = getSupabaseBrowserClient();
      const { data: roomData, error: roomError } = await supabase
        .from("squad_rooms")
        .select("*")
        .eq("room_code", normalizedCode)
        .maybeSingle();

      if (roomError) {
        setError(roomError.message);
        return;
      }

      if (!roomData) {
        setRawRoom(null);
        setRawMembers([]);
        setNeedsJoin(true);
        setError(null);
        return;
      }

      const typedRoom = roomData as SquadRoom;
      setRawRoom(typedRoom);
      setNeedsJoin(false);

      const { data: memberRows, error: membersError } = await supabase
        .from("squad_members")
        .select(
          "id, room_id, user_id, dietary_pref, vibe_vote, payment_status, paid_amount_inr, paid_at, created_at, student_profiles(display_name)"
        )
        .eq("room_id", typedRoom.id)
        .order("created_at", { ascending: true });

      if (membersError) {
        setError(membersError.message);
        return;
      }

      const mapped: SquadMemberView[] = ((memberRows ?? []) as RawMemberRow[]).map((row) => ({
        id: row.id,
        room_id: row.room_id,
        user_id: row.user_id,
        display_name: extractDisplayName(row),
        dietary_pref: row.dietary_pref,
        vibe_vote: row.vibe_vote,
        payment_status: row.payment_status,
        paid_amount_inr: row.paid_amount_inr,
        paid_at: row.paid_at,
        is_online: false,
      }));

      setRawMembers(mapped);

      if (typedRoom.status !== "LOBBY_OPEN") {
        try {
          const stateOut = await fetchSquadState(normalizedCode);
          setSquadState(stateOut);
        } catch {
          // Keep lobby state if backend match projection is transiently unreachable
        }
      } else {
        setSquadState(null);
      }

      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load squad room.");
    } finally {
      setLoading(false);
    }
  }, [normalizedCode]);

  useEffect(() => {
    if (!normalizedCode || !isSupabaseBrowserConfigured()) {
      return;
    }
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) {
        setLoading(true);
        return hydrateRoom();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [hydrateRoom, normalizedCode, currentUser?.id]);

  // Subscribe to Supabase Realtime channel for postgres_changes, presence & broadcasts
  const roomId = rawRoom?.id ?? null;
  const userId = currentUser?.id ?? null;
  const userDisplayName = currentUser?.display_name ?? "Campus Student";

  useEffect(() => {
    if (!roomId || !userId || !isSupabaseBrowserConfigured()) {
      return;
    }

    const supabase = getSupabaseBrowserClient();
    const channel = supabase.channel(`room:${normalizedCode}`, {
      config: {
        presence: {
          key: userId,
        },
      },
    });

    const syncPresence = () => {
      const state = channel.presenceState<PresenceUser>();
      const nextOnline = new Set<string>();
      for (const [key, presences] of Object.entries(state)) {
        if (Array.isArray(presences) && presences.length > 0) {
          for (const entry of presences) {
            nextOnline.add(entry.user_id || key);
          }
        }
      }
      setOnlineUserIds(nextOnline);
    };

    channel
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "squad_members",
          filter: `room_id=eq.${roomId}`,
        },
        () => {
          void hydrateRoom();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "squad_rooms",
          filter: `id=eq.${roomId}`,
        },
        () => {
          void hydrateRoom();
        }
      )
      .on("presence", { event: "sync" }, syncPresence)
      .on("presence", { event: "join" }, syncPresence)
      .on("presence", { event: "leave" }, syncPresence)
      .on("broadcast", { event: "MATCH_READY" }, ({ payload }) => {
        void hydrateRoom();
        onMatchReadyRef.current?.((payload ?? {}) as Record<string, unknown>);
      })
      .on("broadcast", { event: "PAYMENT_UPDATED" }, ({ payload }) => {
        void hydrateRoom();
        onPaymentUpdatedRef.current?.((payload ?? {}) as Record<string, unknown>);
      })
      .on("broadcast", { event: "MATCH_REROLLED" }, ({ payload }) => {
        void hydrateRoom();
        onMatchRerolledRef.current?.((payload ?? {}) as Record<string, unknown>);
      })
      .on("broadcast", { event: "ROOM_UPDATED" }, () => {
        void hydrateRoom();
      })
      .on("broadcast", { event: "PASS_REVEALED" }, ({ payload }) => {
        void hydrateRoom();
        onPassRevealedRef.current?.((payload ?? {}) as Record<string, unknown>);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({
            user_id: userId,
            display_name: userDisplayName,
            online_at: new Date().toISOString(),
          });
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [roomId, userId, userDisplayName, normalizedCode, hydrateRoom]);

  const joinCurrentRoom = useCallback(
    async (dietaryPref: DietaryPref): Promise<boolean> => {
      if (!isSupabaseBrowserConfigured()) return false;
      setMutating(true);
      setError(null);
      try {
        const supabase = getSupabaseBrowserClient();
        const { error: rpcError } = await supabase.rpc("join_squad_room", {
          p_room_code: normalizedCode,
          p_dietary_pref: dietaryPref,
        });

        if (rpcError) {
          setError(mapLobbyRpcError(rpcError.message));
          return false;
        }

        setNeedsJoin(false);
        await hydrateRoom();
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to join squad room.");
        return false;
      } finally {
        setMutating(false);
      }
    },
    [normalizedCode, hydrateRoom]
  );

  const updateDietaryPref = useCallback(
    async (dietaryPref: DietaryPref) => {
      if (!rawRoom || !currentUser || rawRoom.status !== "LOBBY_OPEN") return;

      setRawMembers((prev) =>
        prev.map((m) =>
          m.user_id === currentUser.id ? { ...m, dietary_pref: dietaryPref } : m
        )
      );

      const supabase = getSupabaseBrowserClient();
      const { error: updateError } = await supabase
        .from("squad_members")
        .update({ dietary_pref: dietaryPref })
        .eq("room_id", rawRoom.id)
        .eq("user_id", currentUser.id);

      if (updateError) {
        setError(updateError.message);
        void hydrateRoom();
      }
    },
    [rawRoom, currentUser, hydrateRoom]
  );

  const updateVibeVote = useCallback(
    async (vibeVote: VibeTag) => {
      if (!rawRoom || !currentUser || rawRoom.status !== "LOBBY_OPEN") return;

      setRawMembers((prev) =>
        prev.map((m) =>
          m.user_id === currentUser.id ? { ...m, vibe_vote: vibeVote } : m
        )
      );

      const supabase = getSupabaseBrowserClient();
      const { error: updateError } = await supabase
        .from("squad_members")
        .update({ vibe_vote: vibeVote })
        .eq("room_id", rawRoom.id)
        .eq("user_id", currentUser.id);

      if (updateError) {
        setError(updateError.message);
        void hydrateRoom();
      }
    },
    [rawRoom, currentUser, hydrateRoom]
  );

  const triggerMatch = useCallback(async (options?: MatchRetryOptions): Promise<SquadStateOut | null> => {
    if (!normalizedCode) return null;
    setMatchLoading(true);
    setMatchError(null);
    setMatchSuggestions([]);
    try {
      const nextState = await triggerYieldMatch(normalizedCode, options);
      setSquadState(nextState);
      setRawRoom((prev) =>
        prev ? { ...prev, status: nextState.status } : prev
      );
      return nextState;
    } catch (err) {
      if (err instanceof ApiError) {
        setMatchError(err.message);
        setMatchSuggestions(err.suggestions ?? []);
      } else {
        setMatchError(
          err instanceof Error ? err.message : "Failed to run Swiggy AI Yield Match."
        );
      }
      return null;
    } finally {
      setMatchLoading(false);
    }
  }, [normalizedCode]);

  const { room, vibeCounts } = useMemo(() => {
    const emptyCounts: Record<VibeTag, number> = {
      "Chill Aesthetic Cafe": 0,
      "Boardgame & Coffee Spot": 0,
      "Rooftop Hangout": 0,
    };

    if (!rawRoom) {
      return { room: null, vibeCounts: emptyCounts };
    }

    const membersWithPresence: SquadMemberView[] = rawMembers.map((member) => ({
      ...member,
      is_online:
        onlineUserIds.has(member.user_id) ||
        (Boolean(currentUser?.id) && member.user_id === currentUser?.id),
    }));

    const tallies = computeSquadTallies(
      membersWithPresence,
      rawRoom.host_id,
      rawRoom.vibe_tag
    );

    const view: SquadRoomView = {
      ...rawRoom,
      members: membersWithPresence,
      veg_count: tallies.vegCount,
      non_veg_count: tallies.nonVegCount,
      leading_vibe: tallies.leadingVibe,
    };

    return { room: view, vibeCounts: tallies.vibeCounts };
  }, [rawRoom, rawMembers, onlineUserIds, currentUser?.id]);

  return {
    room,
    squadState,
    mysteryMatch: squadState?.mystery_match ?? null,
    revealedPass: squadState?.revealed_pass ?? null,
    vibeCounts,
    onlineUserIds,
    loading,
    needsJoin,
    error,
    mutating,
    matchLoading,
    matchError,
    matchSuggestions,
    refresh: hydrateRoom,
    joinCurrentRoom,
    updateDietaryPref,
    updateVibeVote,
    triggerMatch,
  };
}
