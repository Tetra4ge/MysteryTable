"use client";

import { useState } from "react";
import { Loader2, X } from "lucide-react";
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
  const refundInr = Math.round(budgetTierInr * 0.9);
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
      <div className="w-full max-w-md overflow-hidden rounded-[4px] border border-white/[0.12] bg-[#101013] shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] px-6 py-5">
          <div>
            <span className="text-[10px] font-semibold tracking-[0.2em] text-[#8F8B84] uppercase">
              All-Inclusive Per-Head Pass
            </span>
            <h2 className="font-display mt-1 text-2xl font-medium text-[#F3F1EC]">
              Lock Your Share · <span className="font-mono text-lg">{roomCode}</span>
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close checkout modal"
            className="cursor-pointer rounded-[4px] p-1.5 text-[#8F8B84] transition hover:bg-white/[0.06] hover:text-[#F3F1EC] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          {/* Price Summary */}
          <div className="rounded-[4px] border border-white/[0.08] bg-[#0A0A0C] p-4">
            <div className="flex items-baseline justify-between">
              <div>
                <p className="text-xs font-medium text-[#8F8B84]">Fixed Per-Head Total</p>
                <p className="mt-1 text-3xl font-semibold text-[#F3F1EC] tabular-nums">
                  ₹{budgetTierInr}
                  <span className="ml-2 text-xs font-medium text-[#E86A28]">
                    ({savingsPct}% off ~₹{retailValue} value)
                  </span>
                </p>
              </div>
              <span className="text-[11px] font-medium text-[#D6D2CA] tabular-nums">
                {paidCount} / {totalMembers} Paid
              </span>
            </div>
            <p className="mt-2.5 text-[11px] text-[#8F8B84]">
              Includes GST &amp; café service —{" "}
              <span className="font-medium text-[#F3F1EC]">₹0 due at the table</span>.
            </p>
          </div>

          {/* Dietary Allocation */}
          <div className="flex items-center justify-between rounded-[4px] border border-white/[0.08] bg-[#0A0A0C] px-4 py-3">
            <span className="text-xs text-[#8F8B84]">Locked Meal Allocation</span>
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#F3F1EC]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  dietaryPref === "VEG" ? "bg-[#F3F1EC]" : "bg-[#E86A28]"
                }`}
              />
              {dietaryPref === "VEG" ? "1x Veg Tasting Combo" : "1x Non-Veg Tasting Combo"}
            </span>
          </div>

          {/* Payment Method Selector */}
          <div className="space-y-2">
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
                  className={`cursor-pointer rounded-[4px] border py-2.5 text-xs font-semibold transition-colors ${
                    paymentMethod === opt.id
                      ? "border-[#F3F1EC] bg-[#F3F1EC] text-[#0A0A0C]"
                      : "border-white/[0.1] bg-[#0A0A0C] text-[#9E9A93] hover:border-white/[0.25]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-[#6E6B65]">
              Demo pass checkout — no real UPI charge is made.
            </p>
          </div>

          {/* Anti-Spoiler & Guardrail Policy */}
          <div className="border-l-2 border-white/[0.2] bg-[#0D0D10] py-2.5 pr-3 pl-3.5 text-[11px] leading-relaxed text-[#8F8B84]">
            Prepaid pass locks permanently <strong className="text-[#F3F1EC]">45 mins before dining</strong>.
            One complimentary monthly Re-Roll or{" "}
            <strong className="text-[#F3F1EC]">₹{refundInr} DineCash refund (90%)</strong>{" "}
            stays available prior to reveal.
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-[4px] border border-rose-400/30 bg-[#171012] px-3 py-2 text-xs text-rose-200"
            >
              {error}
            </div>
          )}

          <button
            type="button"
            data-testid="confirm-pay-btn"
            disabled={submitting}
            onClick={() => void onConfirmPay(paymentMethod)}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-[4px] bg-[#E86A28] px-4 py-3 text-sm font-semibold text-[#0A0A0C] transition hover:bg-[#f27a38] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Locking ₹{budgetTierInr} Pass...
              </>
            ) : (
              <span>Pay &amp; Lock ₹{budgetTierInr} Share</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
