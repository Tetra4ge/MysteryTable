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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-[6px] border border-white/[0.11] bg-[#110F14] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#E5C185]/30 bg-[#E5C185]/10 px-2.5 py-1 text-[11px] font-semibold text-[#E5C185]">
              <Sparkles className="h-3 w-3" />
              All-Inclusive Per-Head Pass
            </span>
            <h2 className="font-display mt-2 text-2xl font-semibold text-[#F5EFE6]">
              Lock Your Share • <span className="font-mono text-lg">{roomCode}</span>
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close checkout modal"
            className="cursor-pointer rounded-[4px] p-1.5 text-[#A89F94] transition hover:bg-white/[0.06] hover:text-[#F5EFE6] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {/* Price Summary */}
          <div className="rounded-[5px] border border-white/[0.08] bg-[#09080B] p-4">
            <div className="flex items-baseline justify-between">
              <div>
                <p className="text-xs font-medium text-[#A89F94]">Your Fixed Per-Head Total</p>
                <p className="mt-0.5 font-display text-3xl font-semibold text-[#F5EFE6]">
                  ₹{budgetTierInr}
                  <span className="ml-2 font-sans text-xs font-semibold text-emerald-400">
                    ({savingsPct}% off ~₹{retailValue} value)
                  </span>
                </p>
              </div>
              <span className="rounded-[4px] border border-emerald-500/25 bg-emerald-500/12 px-2 py-1 text-[11px] font-bold text-emerald-300">
                {paidCount} / {totalMembers} Paid
              </span>
            </div>
            <p className="mt-2 text-[11px] text-[#A89F94]">
              Includes GST &amp; taxes —{" "}
              <span className="font-semibold text-[#F5EFE6]">₹0 due at the restaurant</span>.
            </p>
          </div>

          {/* Dietary Allocation */}
          <div className="flex items-center justify-between rounded-[4px] border border-white/[0.08] bg-[#09080B] px-4 py-3">
            <span className="text-xs text-[#A89F94]">Locked Meal Allocation</span>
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
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-[4px] border py-2.5 text-xs font-semibold transition ${
                  paymentMethod === opt.id
                    ? "border-[#FC8019] bg-[#FC8019]/15 text-[#FC8019]"
                    : "border-white/[0.09] bg-[#09080B] text-[#D7CFC5] hover:border-white/[0.2]"
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                {opt.label}
              </button>
            ))}
          </div>

          {/* Anti-Spoiler & Guardrail Policy */}
          <div className="flex items-start gap-2.5 rounded-[4px] border border-[#E5C185]/25 bg-[#E5C185]/[0.06] p-3 text-[11px] leading-relaxed text-[#E7D7BC]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#E5C185]" />
            <span>
              Prepaid pass locks permanently <strong>45 mins before dining</strong>. 1 free
              monthly Re-Roll Token (or 90% DineCash refund) is available prior to T-45 reveal.
            </span>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-[4px] border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
            >
              {error}
            </div>
          )}

          <button
            type="button"
            data-testid="confirm-pay-btn"
            disabled={submitting}
            onClick={() => void onConfirmPay(paymentMethod)}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-[4px] bg-[#FC8019] px-4 py-3 text-sm font-semibold text-[#080709] shadow-lg shadow-[#FC8019]/20 transition hover:bg-[#ff9138] disabled:cursor-not-allowed disabled:opacity-60"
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
