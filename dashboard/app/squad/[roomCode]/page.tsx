"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  Lock,
  Share2,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { CancelDineCashButton } from "@/components/checkout/CancelDineCashButton";
import { PassCheckoutModal } from "@/components/checkout/PassCheckoutModal";
import { ReRollButton } from "@/components/checkout/ReRollButton";
import { McpTraceDrawer } from "@/components/inspector/McpTraceDrawer";
import { SquadFlowStepper } from "@/components/lobby/SquadFlowStepper";
import { SquadLobby } from "@/components/lobby/SquadLobby";
import { BlurredRadiusMap } from "@/components/reveal/BlurredRadiusMap";
import { DemoTimeWarpBar } from "@/components/reveal/DemoTimeWarpBar";
import { MysteryCountdown } from "@/components/reveal/MysteryCountdown";
import { QrRedemptionPass } from "@/components/reveal/QrRedemptionPass";
import { RevealCardFlip } from "@/components/reveal/RevealCardFlip";
import { ScenesCrossSellCard } from "@/components/reveal/ScenesCrossSellCard";
import { LoadingPulse } from "@/components/ui/LoadingPulse";
import { useCountdown } from "@/hooks/useCountdown";
import { useSquadRealtime } from "@/hooks/useSquadRealtime";
import {
  ApiError,
  cancelToDineCash,
  fetchRevealStatus,
  lockSquadPass,
  releaseSquadHold,
  rerollMysteryMatch,
  resizeSquadToPaid,
  triggerDemoFastForward,
} from "@/lib/apiClient";
import type { DietaryPref, RevealedPass } from "@/types/squad";

function SquadRoomSkeleton() {
  return (
    <div className="space-y-4">
      <LoadingPulse className="h-28 w-full rounded-[6px]" />
      <LoadingPulse className="h-64 w-full rounded-[6px]" />
    </div>
  );
}

function formatHoldTimer(holdExpiresAt: string | null, nowMs: number): string {
  if (!holdExpiresAt) return "15:00";
  const diffSec = Math.max(0, Math.floor((new Date(holdExpiresAt).getTime() - nowMs) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function SquadRoomContent() {
  const params = useParams<{ roomCode: string }>();
  const roomCode = (params?.roomCode ?? "").toUpperCase();
  const { studentProfile, loading: authLoading, refreshProfile } = useAuth();

  const [joinDietary, setJoinDietary] = useState<DietaryPref>("VEG");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [rerolling, setRerolling] = useState(false);
  const [resolvingHold, setResolvingHold] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [warping, setWarping] = useState(false);
  const [traceOpen, setTraceOpen] = useState(false);
  const [rosterExpanded, setRosterExpanded] = useState(false);
  const [reminderCopied, setReminderCopied] = useState(false);
  const [revealedPassOverride, setRevealedPassOverride] = useState<RevealedPass | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const {
    room,
    squadState,
    mysteryMatch,
    revealedPass,
    vibeCounts,
    loading: roomLoading,
    needsJoin,
    error,
    mutating,
    matchLoading,
    matchError,
    matchSuggestions,
    refresh,
    joinCurrentRoom,
    updateDietaryPref,
    updateVibeVote,
    triggerMatch,
  } = useSquadRealtime(roomCode, studentProfile, {
    onMatchRerolled: () => {
      setRevealedPassOverride(null);
      void refreshProfile();
    },
    onPassRevealed: () => {
      setActionBanner("T-45 reached! Your MysteryTable & Swiggy Scenes pairing are unlocked.");
    },
  });

  useEffect(() => {
    if (room?.status !== "PAYMENT_HOLD" || !room.hold_expires_at) {
      return;
    }
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [room?.status, room?.hold_expires_at]);

  const effectiveRevealedPass = revealedPassOverride ?? revealedPass ?? null;
  const isUnveiled = Boolean(
    room &&
      (room.status === "UNVEILED_T45" ||
        room.status === "CHECKED_IN" ||
        mysteryMatch?.is_revealed ||
        effectiveRevealedPass)
  );

  const handleReachZero = useCallback(async () => {
    if (!room || room.status !== "MYSTERY_LOCKED") return;
    try {
      const res = await fetchRevealStatus(room.room_code);
      if (res.is_revealed && res.revealed_pass) {
        setRevealedPassOverride(res.revealed_pass);
        await refresh();
      }
    } catch {
      // Realtime PASS_REVEALED or manual refresh will recover cleanly
    }
  }, [room, refresh]);

  const countdown = useCountdown({
    revealAt: mysteryMatch?.reveal_at,
    serverTime: squadState?.server_time,
    isRevealed: isUnveiled,
    onReachZero: () => void handleReachZero(),
  });

  if (authLoading || roomLoading) {
    return <SquadRoomSkeleton />;
  }

  const members = room?.members ?? [];
  const totalMembers = Math.max(1, members.length);
  const paidCount = members.filter((m) => m.payment_status === "PAID").length;
  const myMember = studentProfile
    ? members.find((m) => m.user_id === studentProfile.id) ?? null
    : null;
  const myPaid = myMember?.payment_status === "PAID";
  const unpaidMembers = members.filter((m) => m.payment_status !== "PAID");
  const holdTimer =
    room?.status === "PAYMENT_HOLD" ? formatHoldTimer(room.hold_expires_at, nowMs) : null;
  const shouldCollapseLobby =
    room != null &&
    (room.status === "MYSTERY_LOCKED" ||
      room.status === "UNVEILED_T45" ||
      room.status === "CHECKED_IN");

  async function copyPaymentReminder() {
    if (!room) return;
    const names = unpaidMembers.map((m) => m.display_name).join(", ");
    const url = `${window.location.origin}/squad/${room.room_code}`;
    const text = `Hey${names ? ` ${names}` : ""}! Lock your ₹${room.budget_tier_inr} share for MysteryTable room ${room.room_code}: ${url}`;
    try {
      await navigator.clipboard.writeText(text);
      setReminderCopied(true);
      setTimeout(() => setReminderCopied(false), 2000);
    } catch {
      setActionError("Unable to copy payment reminder link.");
    }
  }

  const showPaymentProgress =
    room &&
    (room.status === "YIELD_MATCHED" ||
      room.status === "PAYMENT_HOLD" ||
      room.status === "MYSTERY_LOCKED");

  const showRevealStage =
    room &&
    mysteryMatch &&
    (room.status === "MYSTERY_LOCKED" ||
      room.status === "UNVEILED_T45" ||
      room.status === "CHECKED_IN" ||
      isUnveiled);

  const isPastRevealWindow = Boolean(
    isUnveiled ||
      (mysteryMatch &&
        new Date(mysteryMatch.reveal_at).getTime() <=
          (squadState?.server_time ? new Date(squadState.server_time).getTime() : nowMs))
  );

  async function handleConfirmPay(paymentMethod: "SWIGGY_UPI" | "SIMULATED_UPI") {
    if (!room) return;
    setPaying(true);
    setPayError(null);
    setActionError(null);
    try {
      const res = await lockSquadPass(room.room_code, paymentMethod);
      setCheckoutOpen(false);
      setActionBanner(
        res.status === "MYSTERY_LOCKED"
          ? "All squad shares locked! Mystery Pass is ready for T-45 unveil."
          : `Your ₹${res.paid_amount_inr} share is locked (${res.paid_count}/${res.total_members} paid).`
      );
      await refresh();
    } catch (err) {
      setPayError(
        err instanceof ApiError ? err.message : "Failed to lock your share. Please try again."
      );
    } finally {
      setPaying(false);
    }
  }

  async function handleResolveHold(choice: "resize" | "release") {
    if (!room) return;
    setResolvingHold(true);
    setActionError(null);
    setActionBanner(null);
    try {
      if (choice === "resize") {
        const res = await resizeSquadToPaid(room.room_code);
        setActionBanner(`Table locked for ${res.total_members}. Mystery Pass is ready for T-45 unveil.`);
      } else {
        await releaseSquadHold(room.room_code);
        setActionBanner("Table released. Paid shares were refunded.");
      }
      await refresh();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Unable to update the held table.");
    } finally {
      setResolvingHold(false);
    }
  }

  async function handleConfirmReroll() {
    if (!room) return;
    setRerolling(true);
    setActionError(null);
    setActionBanner(null);
    try {
      const res = await rerollMysteryMatch(room.room_code);
      setActionBanner(
        `Swapped to a new hidden cafe! (${res.tokens_remaining} monthly Re-Roll left)`
      );
      await Promise.all([refresh(), refreshProfile()]);
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Unable to re-roll mystery venue."
      );
    } finally {
      setRerolling(false);
    }
  }

  async function handleCancelDineCash() {
    if (!room) return;
    setCancelling(true);
    setActionError(null);
    setActionBanner(null);
    try {
      const res = await cancelToDineCash(room.room_code);
      setActionBanner(
        `Pass cancelled pre-T-45. ₹${res.credited_dinecash_inr} credited to Swiggy DineCash.`
      );
      await Promise.all([refresh(), refreshProfile()]);
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Unable to cancel pass."
      );
    } finally {
      setCancelling(false);
    }
  }

  async function handleFastForward() {
    if (!room) return;
    setWarping(true);
    setActionError(null);
    countdown.triggerVisualWarp();
    try {
      const res = await triggerDemoFastForward(room.room_code);
      if (res.revealed_pass) {
        setRevealedPassOverride(res.revealed_pass);
      }
      setActionBanner("T-45 Time-Warp complete! Venue unveiled & Swiggy Scenes paired.");
      await refresh();
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Time-Warp failed. Please try again."
      );
    } finally {
      setWarping(false);
    }
  }

  const matchActionSlot =
    room && mysteryMatch && !isUnveiled ? (
      <div className="flex flex-wrap items-center gap-2.5">
        {myPaid ? (
          <span
            data-testid="my-share-locked-badge"
            className="inline-flex items-center gap-2 rounded-[4px] border border-white/[0.12] bg-[#16161A] px-3.5 py-2 text-xs font-medium text-[#F3F1EC] tabular-nums"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#E86A28]" />
            My Share Locked (₹{room.budget_tier_inr})
          </span>
        ) : (
          <button
            type="button"
            data-testid="open-checkout-btn"
            onClick={() => {
              setPayError(null);
              setCheckoutOpen(true);
            }}
            className="inline-flex cursor-pointer items-center gap-2 rounded-[4px] bg-[#E86A28] px-4 py-2 text-xs font-semibold text-[#0A0A0C] transition hover:bg-[#f27a38]"
          >
            <Lock className="h-3.5 w-3.5" />
            Lock My Share (₹{room.budget_tier_inr})
          </button>
        )}
      </div>
    ) : undefined;

  const campusCoords = room ? { lat: room.campus_lat, lng: room.campus_lng } : null;
  const canInspect =
    process.env.NEXT_PUBLIC_ENABLE_DEMO_CONTROLS === "true" && room && !needsJoin;

  return (
    <div
      data-trace-open={traceOpen || undefined}
      className={traceOpen ? "grid items-start gap-6 lg:grid-cols-[440px_1fr]" : undefined}
    >
    <div className="min-w-0 space-y-5" data-testid="squad-room-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/lobby"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8F8B84] transition hover:text-[#F3F1EC]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Lobby
        </Link>

        {canInspect && (
          <button
            type="button"
            data-testid="toggle-trace-drawer-btn"
            onClick={() => setTraceOpen(!traceOpen)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-[4px] border border-white/[0.12] bg-[#101013] px-3 py-1.5 text-xs font-medium text-[#D6D2CA] transition hover:border-white/[0.28] hover:text-[#F3F1EC]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#E86A28]" />
            Under the Hood: Live Swiggy MCP Agent
          </button>
        )}
      </div>

      {(error || actionError) && (
        <div
          role="alert"
          data-testid="squad-room-error"
          className="flex items-start gap-2.5 rounded-[4px] border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{actionError || error}</span>
        </div>
      )}

      {actionBanner && (
        <div
          data-testid="squad-action-banner"
          className="flex items-center gap-2.5 rounded-[4px] border border-white/[0.14] bg-[#141417] p-3.5 text-xs text-[#F3F1EC]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E86A28]" />
          <span>{actionBanner}</span>
        </div>
      )}

      {needsJoin ? (
        <div
          data-testid="join-invite-card"
          className="mx-auto max-w-md space-y-5 rounded-[4px] border border-white/[0.1] bg-[#101013] p-6 text-center"
        >
          <div className="space-y-1.5">
            <p className="text-[10px] font-medium tracking-[0.2em] text-[#8F8B84] uppercase">
              Squad Invitation
            </p>
            <h1 className="font-display text-3xl font-medium text-[#F3F1EC]">
              Join Squad Room{" "}
              <span className="font-mono text-2xl text-[#E86A28]">{roomCode}</span>
            </h1>
            <p className="text-xs text-[#8F8B84]">
              Pick your dietary preference to enter your friends&apos; MysteryTable room.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              data-testid="invite-dietary-veg"
              onClick={() => setJoinDietary("VEG")}
              className={`cursor-pointer rounded-[4px] border py-2.5 text-xs font-semibold transition-colors ${
                joinDietary === "VEG"
                  ? "border-[#F3F1EC] bg-[#F3F1EC] text-[#0A0A0C]"
                  : "border-white/[0.1] bg-[#0A0A0C] text-[#9E9A93] hover:border-white/[0.25]"
              }`}
            >
              Pure Veg
            </button>

            <button
              type="button"
              data-testid="invite-dietary-nonveg"
              onClick={() => setJoinDietary("NON_VEG")}
              className={`cursor-pointer rounded-[4px] border py-2.5 text-xs font-semibold transition-colors ${
                joinDietary === "NON_VEG"
                  ? "border-[#F3F1EC] bg-[#F3F1EC] text-[#0A0A0C]"
                  : "border-white/[0.1] bg-[#0A0A0C] text-[#9E9A93] hover:border-white/[0.25]"
              }`}
            >
              Non-Veg
            </button>
          </div>

          <button
            type="button"
            data-testid="join-squad-confirm"
            disabled={mutating}
            onClick={() => void joinCurrentRoom(joinDietary)}
            className="w-full cursor-pointer rounded-[4px] bg-[#E86A28] px-4 py-3 text-sm font-semibold text-[#0A0A0C] transition hover:bg-[#f27a38] disabled:opacity-60"
          >
            {mutating ? "Joining Room..." : "Join Squad Room"}
          </button>
        </div>
      ) : room && studentProfile ? (
        <div className="space-y-5">
          <SquadFlowStepper
            status={room.status}
            paidCount={paidCount}
            totalMembers={totalMembers}
            budgetTierInr={room.budget_tier_inr}
            holdTimer={holdTimer}
          />

          {showPaymentProgress && (
            <div
              data-testid="payment-progress"
              className="rounded-[4px] border border-white/[0.1] bg-[#101013] px-5 py-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      room.status === "MYSTERY_LOCKED"
                        ? "bg-[#F3F1EC]"
                        : "bg-[#E86A28]"
                    }`}
                  />
                  <span className="text-xs font-medium text-[#F3F1EC] tabular-nums">
                    {room.status === "MYSTERY_LOCKED"
                      ? `${paidCount} / ${totalMembers} Paid — Mystery Pass Locked`
                      : room.status === "PAYMENT_HOLD"
                        ? `${paidCount} / ${totalMembers} Paid — Hold expires in ${holdTimer}`
                        : `${paidCount} / ${totalMembers} Paid — Prepay per-head share to lock table`}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {room.status === "PAYMENT_HOLD" && unpaidMembers.length > 0 && (
                    <button
                      type="button"
                      data-testid="copy-payment-reminder-btn"
                      onClick={() => void copyPaymentReminder()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-white/[0.12] bg-[#0A0A0C] px-3 py-1.5 text-[11px] font-medium text-[#D6D2CA] transition hover:border-white/[0.28]"
                    >
                      {reminderCopied ? (
                        <Check className="h-3 w-3 text-[#E86A28]" />
                      ) : (
                        <Share2 className="h-3 w-3 text-[#8F8B84]" />
                      )}
                      {reminderCopied ? "Reminder Copied" : "Copy Reminder"}
                    </button>
                  )}

                  {!myPaid && room.status !== "MYSTERY_LOCKED" && (
                    <button
                      type="button"
                      onClick={() => {
                        setPayError(null);
                        setCheckoutOpen(true);
                      }}
                      className="cursor-pointer rounded-[4px] bg-[#E86A28] px-3.5 py-1.5 text-[11px] font-semibold text-[#0A0A0C] hover:bg-[#f27a38]"
                    >
                      Pay ₹{room.budget_tier_inr}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {room.status === "PAYMENT_HOLD" &&
            studentProfile.id === room.host_id &&
            paidCount >= 2 &&
            paidCount < totalMembers && (
              <div
                role="status"
                data-testid="hold-resize-notice"
                className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-white/[0.14] border-l-2 border-l-[#E86A28] bg-[#141210] px-5 py-3.5 text-xs text-[#F3F1EC]"
              >
                <span>
                  {totalMembers - paidCount === 1
                    ? "1 friend hasn't paid"
                    : `${totalMembers - paidCount} friends haven't paid`}{" "}
                  — lock the table for {paidCount} instead, or release it?
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    data-testid="resize-squad-btn"
                    disabled={resolvingHold}
                    onClick={() => void handleResolveHold("resize")}
                    className="cursor-pointer rounded-[4px] bg-[#E86A28] px-3 py-1.5 text-[11px] font-semibold text-[#0A0A0C] hover:bg-[#f27a38] disabled:opacity-60"
                  >
                    Lock for {paidCount}
                  </button>
                  <button
                    type="button"
                    data-testid="release-hold-btn"
                    disabled={resolvingHold}
                    onClick={() => void handleResolveHold("release")}
                    className="cursor-pointer rounded-[4px] border border-white/[0.15] px-3 py-1.5 text-[11px] font-medium text-[#D6D2CA] disabled:opacity-60"
                  >
                    Release table
                  </button>
                </div>
              </div>
            )}

          {room.status === "CANCELLED_DINECASH" && (
            <div
              data-testid="cancelled-dinecash-banner"
              className="space-y-1.5 rounded-[4px] border border-white/[0.1] bg-[#101013] p-5 text-center"
            >
              <p className="font-display text-xl font-medium text-[#F3F1EC]">
                Pass Cancelled &amp; Converted to Swiggy DineCash
              </p>
              <p className="text-xs text-[#8F8B84]">
                90% of prepaid shares were credited to members&apos; Swiggy DineCash wallet.
              </p>
            </div>
          )}

          {/* Phase 6: Presenter Time-Warp + Countdown -> 3D Card-Flip Reveal */}
          {showRevealStage && mysteryMatch && (
            <div className="space-y-4">
              <DemoTimeWarpBar
                visible={room.status === "MYSTERY_LOCKED" && !isUnveiled}
                warping={warping}
                onFastForward={handleFastForward}
              />

              <RevealCardFlip
                isRevealed={isUnveiled}
                revealedPass={effectiveRevealedPass}
                qrSlot={
                  effectiveRevealedPass && (
                    <QrRedemptionPass
                      pass={effectiveRevealedPass}
                      roomCode={room.room_code}
                      isCheckedIn={room.status === "CHECKED_IN"}
                      onCheckedIn={(result) => {
                        setActionBanner(result.message);
                        void refresh();
                      }}
                    />
                  )
                }
                mapSlot={
                  effectiveRevealedPass && campusCoords && (
                    <BlurredRadiusMap
                      campusCoords={campusCoords}
                      blurredZone={mysteryMatch.blurred_zone}
                      revealedVenue={effectiveRevealedPass.venue}
                    />
                  )
                }
                scenesSlot={
                  effectiveRevealedPass && (
                    <ScenesCrossSellCard
                      event={effectiveRevealedPass.paired_scenes_event}
                      locality={effectiveRevealedPass.venue.locality}
                    />
                  )
                }
                frontFace={
                  <MysteryCountdown
                    budgetTierInr={room.budget_tier_inr}
                    paxCount={totalMembers}
                    slotTime={room.slot_time}
                    formattedCountdown={countdown.formatted}
                    isWarping={countdown.isWarping}
                    mysteryMatch={mysteryMatch}
                    mapSlot={
                      // Unmounted after reveal so only one map is ever live.
                      !isUnveiled && campusCoords ? (
                        <BlurredRadiusMap
                          key={mysteryMatch.mystery_token}
                          campusCoords={campusCoords}
                          blurredZone={mysteryMatch.blurred_zone}
                        />
                      ) : undefined
                    }
                    rerollSlot={
                      <ReRollButton
                        tokensRemaining={studentProfile.monthly_rerolls_remaining}
                        isRevealed={isUnveiled}
                        isPastRevealWindow={isPastRevealWindow}
                        rerolling={rerolling}
                        onConfirmReroll={handleConfirmReroll}
                      />
                    }
                    cancelSlot={
                      !isUnveiled && !isPastRevealWindow ? (
                        <CancelDineCashButton
                          roomCode={room.room_code}
                          budgetTierInr={room.budget_tier_inr}
                          paidCount={paidCount}
                          cancelling={cancelling}
                          onConfirmCancel={handleCancelDineCash}
                        />
                      ) : undefined
                    }
                  />
                }
              />
            </div>
          )}

          {shouldCollapseLobby ? (
            <div className="rounded-[4px] border border-white/[0.09] bg-[#101013]">
              <button
                type="button"
                data-testid="toggle-collapsed-roster-btn"
                onClick={() => setRosterExpanded((prev) => !prev)}
                className="flex w-full cursor-pointer items-center justify-between px-5 py-3.5 text-left text-xs transition hover:bg-white/[0.02]"
              >
                <span className="font-medium text-[#F3F1EC] tabular-nums">
                  Squad Roster · {paidCount} / {totalMembers} Paid · {room.veg_count} Veg,{" "}
                  {room.non_veg_count} Non-Veg
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#8F8B84]">
                  {rosterExpanded ? "Hide Details" : "View Details"}
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      rosterExpanded ? "rotate-180" : ""
                    }`}
                  />
                </span>
              </button>

              {rosterExpanded && (
                <div className="border-t border-white/[0.08] p-5">
                  <SquadLobby
                    room={room}
                    vibeCounts={vibeCounts}
                    currentUserId={studentProfile.id}
                    onChangeDietary={(pref) => void updateDietaryPref(pref)}
                    onChangeVibe={(vibe) => void updateVibeVote(vibe)}
                    onTriggerMatch={(options) => void triggerMatch(options)}
                    matching={matchLoading}
                    matchError={matchError}
                    matchSuggestions={matchSuggestions}
                    mysteryMatch={showRevealStage ? null : mysteryMatch}
                    matchActionSlot={matchActionSlot}
                  />
                </div>
              )}
            </div>
          ) : (
            <SquadLobby
              room={room}
              vibeCounts={vibeCounts}
              currentUserId={studentProfile.id}
              onChangeDietary={(pref) => void updateDietaryPref(pref)}
              onChangeVibe={(vibe) => void updateVibeVote(vibe)}
              onTriggerMatch={(options) => void triggerMatch(options)}
              matching={matchLoading}
              matchError={matchError}
              matchSuggestions={matchSuggestions}
              mysteryMatch={showRevealStage ? null : mysteryMatch}
              matchActionSlot={matchActionSlot}
            />
          )}

          {mysteryMatch && !showRevealStage && !isUnveiled && room.status !== "CANCELLED_DINECASH" && (
            <div className="space-y-3 rounded-[4px] border border-white/[0.09] bg-[#101013] p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8F8B84]">
                  Pre-Reveal Squad Guardrails
                </h3>
                <span className="text-[11px] text-[#8F8B84] tabular-nums">
                  DineCash Balance: ₹{studentProfile.dinecash_balance_inr}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-start">
                <ReRollButton
                  tokensRemaining={studentProfile.monthly_rerolls_remaining}
                  isRevealed={isUnveiled}
                  isPastRevealWindow={isPastRevealWindow}
                  rerolling={rerolling}
                  onConfirmReroll={handleConfirmReroll}
                />

                {!isPastRevealWindow && (
                  <CancelDineCashButton
                    roomCode={room.room_code}
                    budgetTierInr={room.budget_tier_inr}
                    paidCount={paidCount}
                    cancelling={cancelling}
                    onConfirmCancel={handleCancelDineCash}
                  />
                )}
              </div>
            </div>
          )}

          <PassCheckoutModal
            open={checkoutOpen}
            roomCode={room.room_code}
            budgetTierInr={room.budget_tier_inr}
            estimatedRetailValueInr={mysteryMatch?.estimated_retail_value_inr}
            dietaryPref={myMember?.dietary_pref ?? "VEG"}
            paidCount={paidCount}
            totalMembers={totalMembers}
            submitting={paying}
            error={payError}
            onClose={() => setCheckoutOpen(false)}
            onConfirmPay={handleConfirmPay}
          />
        </div>
      ) : null}
    </div>
    {traceOpen && <McpTraceDrawer roomCode={roomCode} onClose={() => setTraceOpen(false)} />}
    </div>
  );
}

export default function SquadRoomPage() {
  return (
    <Suspense fallback={<SquadRoomSkeleton />}>
      <SquadRoomContent />
    </Suspense>
  );
}
