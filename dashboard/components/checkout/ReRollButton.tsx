"use client";

import { useState } from "react";
import { Lock, RefreshCw, Sparkles } from "lucide-react";

interface ReRollButtonProps {
  tokensRemaining: number;
  isRevealed: boolean;
  isPastRevealWindow?: boolean;
  rerolling: boolean;
  onConfirmReroll: () => Promise<void>;
}

export function ReRollButton({
  tokensRemaining,
  isRevealed,
  isPastRevealWindow = false,
  rerolling,
  onConfirmReroll,
}: ReRollButtonProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  const lockedAtT45 = isRevealed || isPastRevealWindow;
  const noTokensLeft = tokensRemaining < 1;
  const disabled = lockedAtT45 || noTokensLeft || rerolling;

  let buttonLabel = `Re-Roll Mystery Venue (${tokensRemaining} Free Left)`;
  if (rerolling) {
    buttonLabel = "Finding Another Hidden Cafe...";
  } else if (lockedAtT45) {
    buttonLabel = "Locked at T-45";
  } else if (noTokensLeft) {
    buttonLabel = "0 Monthly Re-Rolls Left";
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        data-testid="reroll-btn"
        disabled={disabled}
        onClick={() => setConfirmOpen((prev) => !prev)}
        className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-[4px] border px-3.5 py-2.5 text-xs font-bold transition ${
          disabled
            ? "cursor-not-allowed border-white/[0.08] bg-[#09080B] text-[#6E665E]"
            : "border-[#FC8019]/40 bg-[#FC8019]/10 text-[#FC8019] hover:border-[#FC8019] hover:bg-[#FC8019]/20"
        }`}
      >
        {lockedAtT45 ? (
          <Lock className="h-3.5 w-3.5" />
        ) : (
          <RefreshCw className={`h-3.5 w-3.5 ${rerolling ? "animate-spin" : ""}`} />
        )}
        {buttonLabel}
      </button>

      {confirmOpen && !disabled && (
        <div
          data-testid="reroll-confirm-popover"
          className="space-y-3 rounded-[5px] border border-[#E5C185]/35 bg-[#09080B] p-3.5 text-xs text-[#D7CFC5]"
        >
          <p className="leading-relaxed">
            Swap to a different hidden cafe matching your squad? Uses{" "}
            <strong className="text-[#FC8019]">1 monthly Re-Roll Token</strong> and permanently
            excludes the current venue.
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              className="cursor-pointer rounded-[4px] border border-white/[0.1] px-3 py-1.5 text-[11px] font-semibold text-[#D7CFC5] hover:bg-[#110F14]"
            >
              Keep Current
            </button>
            <button
              type="button"
              data-testid="reroll-confirm-btn"
              onClick={() => {
                setConfirmOpen(false);
                void onConfirmReroll();
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] bg-[#FC8019] px-3 py-1.5 text-[11px] font-bold text-[#080709] hover:bg-[#ff9138]"
            >
              <Sparkles className="h-3 w-3" />
              Confirm Re-Roll
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
