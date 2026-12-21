"use client";

import { useState } from "react";

interface CancelDineCashButtonProps {
  roomCode: string;
  budgetTierInr: number;
  paidCount: number;
  cancelling: boolean;
  disabled?: boolean;
  onConfirmCancel: () => Promise<void>;
}

export function CancelDineCashButton({
  roomCode,
  budgetTierInr,
  paidCount,
  cancelling,
  disabled = false,
  onConfirmCancel,
}: CancelDineCashButtonProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const refundInr = Math.round(budgetTierInr * 0.9);

  return (
    <div className="space-y-2">
      <button
        type="button"
        data-testid="cancel-dinecash-btn"
        disabled={cancelling || disabled}
        onClick={() => setConfirmOpen((prev) => !prev)}
        className="w-full cursor-pointer whitespace-nowrap rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] px-3.5 py-2.5 text-xs font-medium text-[#D6D2CA] transition hover:border-rose-400/50 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {cancelling
          ? "Converting..."
          : `Cancel to DineCash (₹${refundInr} back)`}
      </button>

      {confirmOpen && !cancelling && !disabled && (
        <div
          data-testid="cancel-dinecash-confirm-popover"
          className="space-y-3 rounded-[4px] border border-white/[0.14] bg-[#0A0A0C] p-3.5 text-xs text-[#D6D2CA]"
        >
          <p className="leading-relaxed">
            Cancel <span className="font-mono text-[#F3F1EC]">{roomCode}</span> for the
            entire squad?{" "}
            {paidCount > 0
              ? `All ${paidCount} paid ${paidCount === 1 ? "member receives" : "members receive"} ₹${refundInr} DineCash (90% of ₹${budgetTierInr}).`
              : "No shares have been paid yet."}
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              className="cursor-pointer rounded-[4px] border border-white/[0.1] px-3 py-1.5 text-[11px] font-medium text-[#D6D2CA] hover:border-white/[0.25]"
            >
              Keep Pass
            </button>
            <button
              type="button"
              data-testid="cancel-dinecash-confirm-btn"
              onClick={() => {
                setConfirmOpen(false);
                void onConfirmCancel();
              }}
              className="cursor-pointer rounded-[4px] border border-rose-400/50 bg-[#1B1113] px-3 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-[#281619]"
            >
              Confirm Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
