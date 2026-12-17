"use client";

import { Crown, UserPlus } from "lucide-react";
import type { SquadMemberView } from "@/types/squad";

interface MemberListProps {
  members: SquadMemberView[];
  hostId: string;
  squadSize: number;
  currentUserId?: string;
}

export function MemberList({
  members,
  hostId,
  squadSize,
  currentUserId,
}: MemberListProps) {
  const openSeats = Math.max(0, squadSize - members.length);

  return (
    <div className="space-y-2.5" data-testid="member-list">
      {members.map((member) => {
        const isHost = member.user_id === hostId;
        const isSelf = member.user_id === currentUserId;
        const initial = (member.display_name || "S").charAt(0).toUpperCase();

        return (
          <div
            key={member.id}
            data-testid="squad-member-row"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#232938] bg-[#0B0D12] px-4 py-3"
          >
            <div className="flex items-center gap-3">
              <div className="relative flex h-9 w-9 items-center justify-center rounded-full bg-[#1D2330] text-sm font-bold text-zinc-100">
                {initial}
                {member.is_online && (
                  <span
                    data-testid="online-dot"
                    title="Online in room"
                    className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0B0D12] bg-emerald-400"
                  />
                )}
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-zinc-100">
                    {member.display_name}
                  </span>
                  {isSelf && (
                    <span className="rounded-md bg-[#232938] px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                      You
                    </span>
                  )}
                  {isHost && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#FC8019]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#FC8019]">
                      <Crown className="h-2.5 w-2.5" />
                      Host
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-zinc-400">
                  {member.vibe_vote ? `Voted: ${member.vibe_vote}` : "No vibe vote yet"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                  member.dietary_pref === "VEG"
                    ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border border-[#FC8019]/30 bg-[#FC8019]/10 text-[#FC8019]"
                }`}
              >
                {member.dietary_pref === "VEG" ? "Veg" : "Non-Veg"}
              </span>
            </div>
          </div>
        );
      })}

      {Array.from({ length: openSeats }).map((_, idx) => (
        <div
          key={`open-seat-${idx}`}
          className="flex items-center gap-3 rounded-xl border border-dashed border-[#232938] bg-[#0B0D12]/40 px-4 py-3 text-xs text-zinc-500"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-dashed border-[#232938] text-zinc-600">
            <UserPlus className="h-4 w-4" />
          </span>
          <span>Waiting for friend to join...</span>
        </div>
      ))}
    </div>
  );
}
