"use client";

import { UserPlus } from "lucide-react";
import type { SquadMemberView } from "@/types/squad";

interface MemberListProps {
  members: SquadMemberView[];
  hostId: string;
  squadSize: number;
  currentUserId?: string;
  showPaymentStatus?: boolean;
  budgetTierInr?: number;
}

export function MemberList({
  members,
  hostId,
  squadSize,
  currentUserId,
  showPaymentStatus = false,
  budgetTierInr,
}: MemberListProps) {
  const openSeats = Math.max(0, squadSize - members.length);

  return (
    <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]" data-testid="member-list">
      {members.map((member) => {
        const isHost = member.user_id === hostId;
        const isSelf = member.user_id === currentUserId;
        const initial = (member.display_name || "S").charAt(0).toUpperCase();

        return (
          <div
            key={member.id}
            data-testid="squad-member-row"
            className="flex flex-wrap items-center justify-between gap-3 py-3.5"
          >
            <div className="flex items-center gap-3">
              <div className="relative flex h-9 w-9 items-center justify-center rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] text-xs font-semibold text-[#F3F1EC]">
                {initial}
                {member.is_online && (
                  <span
                    data-testid="online-dot"
                    title="Online in room"
                    className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#101013] bg-[#F3F1EC]"
                  />
                )}
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-[#F3F1EC]">
                    {member.display_name}
                  </span>
                  {isSelf && (
                    <span className="text-[10px] font-medium tracking-wider text-[#8F8B84] uppercase">
                      · You
                    </span>
                  )}
                  {isHost && (
                    <span className="text-[10px] font-semibold tracking-wider text-[#E86A28] uppercase">
                      · Host
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#8F8B84]">
                  {member.vibe_vote ? `Voted: ${member.vibe_vote}` : "No atmosphere vote yet"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {showPaymentStatus && (
                <span
                  data-testid="member-payment-status"
                  className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1 text-[11px] font-medium tabular-nums ${
                    member.payment_status === "PAID"
                      ? "border-white/[0.16] bg-[#161514] text-[#F3F1EC]"
                      : "border-white/[0.08] bg-[#0A0A0C] text-[#6E6B65]"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      member.payment_status === "PAID" ? "bg-[#E86A28]" : "bg-[#5A5752]"
                    }`}
                  />
                  {member.payment_status === "PAID"
                    ? `Paid ₹${member.paid_amount_inr || budgetTierInr || ""}`.trim()
                    : member.payment_status === "REFUNDED"
                      ? "Refunded"
                      : "Unpaid"}
                </span>
              )}

              <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/[0.09] bg-[#0A0A0C] px-2.5 py-1 text-[11px] font-medium text-[#D6D2CA]">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    member.dietary_pref === "VEG" ? "bg-[#F3F1EC]" : "bg-[#E86A28]"
                  }`}
                />
                {member.dietary_pref === "VEG" ? "Veg" : "Non-Veg"}
              </span>
            </div>
          </div>
        );
      })}

      {Array.from({ length: openSeats }).map((_, idx) => (
        <div
          key={`open-seat-${idx}`}
          className="flex items-center gap-3 py-3.5 text-xs text-[#5A5752]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-[4px] border border-white/[0.07] bg-[#0A0A0C] text-[#5A5752]">
            <UserPlus className="h-3.5 w-3.5" />
          </span>
          <span>Open seat · awaiting invite</span>
        </div>
      ))}
    </div>
  );
}
