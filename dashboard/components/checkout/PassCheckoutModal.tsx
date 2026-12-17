"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Flame,
  Leaf,
  Loader2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import type { BudgetTierInr, DietaryPref } from "@/types/squad";

interface PassCheckoutModalProps {
  open: boolean;
  roomCode: string;
  budgetTierInr: BudgetTierInr;
  estimatedRetailValueInr?: number;
  dietaryPref: DietaryPref;
  paidCount: number;
  totalMembers: number;
  submitting: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirmPay: (paymentMethod: "SWIGGY_UPI" | "SIMULATED_UPI") => Promise<void>;
}

export function PassCheckoutModal({
  open,
  roomCode,
  budgetTierInr,
  estimatedRetailValueInr,
  dietaryPref,
  paidCount,
  totalMembers,
  submitting,
  error = null,
  onClose,
  onConfirmPay,
}: PassCheckoutModalProps) {
  const [paymentMethod, setPaymentMethod] = useState<"SWIGGY_UPI" | "SIMULATED_UPI">(
    "SWIGGY_UPI"
  );

  if (!open) {
    return null;
  }

  const retailValue = estimatedRetailValueInr ?? budgetTierInr * 2;
  const savingsPct = Math.max(
    10,
    Math.round(((retailValue - budgetTierInr) / Math.max(1, retailValue)) * 100)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="pass-checkout-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#232938] bg-[#141821] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FC8019]/15 px-2.5 py-1 text-[11px] font-bold text-[#FC8019]">
              <Sparkles className="h-3 w-3" />
              All-Inclusive Per-Head Pass
            </span>
            <h2 className="mt-2 text-lg font-bold text-zinc-50">
              Lock Your Share • <span className="font-mono">{roomCode}</span>
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close checkout modal"
            className="cursor-pointer rounded-lg p-1.5 text-zinc-400 transition hover:bg-[#1C2230] hover:text-zinc-200 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {/* Price Summary */}
          <div className="rounded-xl border border-[#232938] bg-[#0B0D12] p-4">
            <div className="flex items-baseline justify-between">
              <div>
                <p className="text-xs font-medium text-zinc-400">Your Fixed Per-Head Total</p>
                <p className="mt-0.5 text-2xl font-extrabold text-zinc-50">
                  ₹{budgetTierInr}
                  <span className="ml-1.5 text-xs font-semibold text-emerald-400">
                    ({savingsPct}% off ~₹{retailValue} value)
                  </span>
                </p>
              </div>
              <span className="rounded-lg bg-emerald-500/15 px-2 py-1 text-[11px] font-bold text-emerald-300">
                {paidCount} / {totalMembers} Paid
              </span>
            </div>
            <p className="mt-2 text-[11px] text-zinc-400">
              Includes GST &amp; taxes —{" "}
              <span className="font-semibold text-zinc-200">₹0 due at the restaurant</span>.
            </p>
          </div>

          {/* Dietary Allocation */}
          <div className="flex items-center justify-between rounded-xl border border-[#232938] bg-[#0B0D12] px-4 py-3">
            <span className="text-xs text-zinc-400">Locked Meal Allocation</span>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                dietaryPref === "VEG" ? "text-emerald-300" : "text-[#FC8019]"
              }`}
            >
              {dietaryPref === "VEG" ? (
                <Leaf className="h-3.5 w-3.5" />
              ) : (
                <Flame className="h-3.5 w-3.5" />
              )}
              {dietaryPref === "VEG" ? "1x Veg Tasting Combo" : "1x Non-Veg Tasting Combo"}
            </span>
          </div>

          {/* Payment Method Selector */}
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                { id: "SWIGGY_UPI", label: "Swiggy UPI" },
                { id: "SIMULATED_UPI", label: "Instant Demo UPI" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPaymentMethod(opt.id)}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition ${
                  paymentMethod === opt.id
                    ? "border-[#FC8019] bg-[#FC8019]/15 text-[#FC8019]"
                    : "border-[#232938] bg-[#0B0D12] text-zinc-300 hover:border-zinc-600"
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                {opt.label}
              </button>
            ))}
          </div>

          {/* Anti-Spoiler & Guardrail Policy */}
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-200">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Prepaid pass locks permanently <strong>45 mins before dining</strong>. 1 free
              monthly Re-Roll Token (or 90% DineCash refund) is available prior to T-45 reveal.
            </span>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
            >
              {error}
            </div>
          )}

          <button
            type="button"
            data-testid="confirm-pay-btn"
            disabled={submitting}
            onClick={() => void onConfirmPay(paymentMethod)}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#FC8019] px-4 py-3 text-sm font-bold text-zinc-950 shadow-lg shadow-[#FC8019]/20 transition hover:bg-[#ff9138] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Locking ₹{budgetTierInr} Pass...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Pay &amp; Lock ₹{budgetTierInr} Share
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
