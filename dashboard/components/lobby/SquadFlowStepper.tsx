"use client";

import type { RoomStatus } from "@/types/squad";

interface SquadFlowStepperProps {
  status: RoomStatus;
  paidCount: number;
  totalMembers: number;
  budgetTierInr: number;
  holdTimer?: string | null;
}

const STEPS = [
  { num: "01", label: "Gather" },
  { num: "02", label: "Matched" },
  { num: "03", label: "Pay Shares" },
  { num: "04", label: "Reveal" },
] as const;

export function formatRoomStatusLabel(status: RoomStatus): string {
  switch (status) {
    case "LOBBY_OPEN":
      return "Open for Friends";
    case "YIELD_MATCHED":
      return "Match Ready";
    case "PAYMENT_HOLD":
      return "Hold Active";
    case "MYSTERY_LOCKED":
      return "Pass Locked";
    case "UNVEILED_T45":
      return "Unlocked";
    case "CHECKED_IN":
      return "Checked In";
    case "CANCELLED_DINECASH":
      return "Cancelled";
    default:
      return status;
  }
}

function getActiveStep(status: RoomStatus): number {
  switch (status) {
    case "LOBBY_OPEN":
      return 0;
    case "YIELD_MATCHED":
      return 1;
    case "PAYMENT_HOLD":
      return 2;
    case "MYSTERY_LOCKED":
    case "UNVEILED_T45":
    case "CHECKED_IN":
      return 3;
    default:
      return 0;
  }
}

export function SquadFlowStepper({
  status,
  paidCount,
  totalMembers,
  budgetTierInr,
  holdTimer = null,
}: SquadFlowStepperProps) {
  if (status === "CANCELLED_DINECASH") {
    return null;
  }

  const activeIndex = getActiveStep(status);
  const unpaidCount = Math.max(0, totalMembers - paidCount);

  let nextLine = "Share the invite code with friends and set everyone's preferences.";
  if (status === "YIELD_MATCHED") {
    nextLine = `Surprise café matched. Each friend pays ₹${budgetTierInr} to lock the table.`;
  } else if (status === "PAYMENT_HOLD") {
    nextLine = `Waiting for ${unpaidCount} ${unpaidCount === 1 ? "friend" : "friends"} to pay ₹${budgetTierInr}${holdTimer ? ` · hold expires in ${holdTimer}` : ""}.`;
  } else if (status === "MYSTERY_LOCKED") {
    nextLine = "All shares paid. Café name & QR unlock 45 minutes before your slot.";
  } else if (status === "UNVEILED_T45") {
    nextLine = "Unlocked. Show the table QR when you arrive — ₹0 left to pay.";
  } else if (status === "CHECKED_IN") {
    nextLine = "Table checked in and confirmed. Enjoy your meal.";
  }

  return (
    <div
      data-testid="squad-flow-stepper"
      className="rounded-[4px] border border-white/[0.09] bg-[#101013] px-5 py-4"
    >
      <div className="grid grid-cols-4 gap-2">
        {STEPS.map((step, idx) => {
          const completed =
            status === "UNVEILED_T45" || status === "CHECKED_IN"
              ? true
              : idx < activeIndex;
          const current =
            status !== "UNVEILED_T45" && status !== "CHECKED_IN" && idx === activeIndex;

          return (
            <div key={step.num} className="space-y-1.5">
              <div
                className={`h-[2px] w-full transition-colors ${
                  completed || current ? "bg-[#E86A28]" : "bg-white/[0.1]"
                }`}
              />
              <div className="flex items-baseline gap-1.5 text-[11px]">
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    completed || current ? "text-[#E86A28]" : "text-[#5A5752]"
                  }`}
                >
                  {step.num}
                </span>
                <span
                  className={`truncate font-medium ${
                    current || completed ? "text-[#F3F1EC]" : "text-[#6E6B65]"
                  }`}
                >
                  {step.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-3 border-t border-white/[0.07] pt-2.5 text-xs text-[#8F8B84]">
        {nextLine}
      </p>
    </div>
  );
}
