import type {
  AfternoonSlotOption,
  BudgetTierOption,
  SquadMemberView,
  VibeTag,
} from "@/types/squad";

export const BUDGET_TIER_OPTIONS: BudgetTierOption[] = [
  {
    tier: 199,
    title: "Chill Byte",
    subtitle: "Snack + Craft Beverage, all-inclusive",
  },
  {
    tier: 299,
    title: "Squad Feast",
    subtitle: "Platter + Side + Cold Brew, all-inclusive",
  },
  {
    tier: 399,
    title: "Rooftop Social",
    subtitle: "Multi-course tasting + Dessert, all-inclusive",
  },
];

export const VIBE_TAG_OPTIONS: VibeTag[] = [
  "Chill Aesthetic Cafe",
  "Boardgame & Coffee Spot",
  "Rooftop Hangout",
];

const AFTERNOON_SLOTS: Array<{ hour: number; minute: number; label: string; time24: string }> = [
  { hour: 14, minute: 30, label: "2:30 PM", time24: "14:30" },
  { hour: 15, minute: 30, label: "3:30 PM", time24: "15:30" },
  { hour: 16, minute: 0, label: "4:00 PM", time24: "16:00" },
  { hour: 16, minute: 30, label: "4:30 PM", time24: "16:30" },
  { hour: 17, minute: 30, label: "5:30 PM", time24: "17:30" },
  { hour: 18, minute: 0, label: "6:00 PM", time24: "18:00" },
];

export function getAfternoonSlotOptions(now: Date = new Date()): AfternoonSlotOption[] {
  return AFTERNOON_SLOTS.map(({ hour, minute, label, time24 }) => {
    const candidate = new Date(now);
    candidate.setHours(hour, minute, 0, 0);
    const isTomorrow = candidate.getTime() <= now.getTime() + 15 * 60 * 1000;
    if (isTomorrow) {
      candidate.setDate(candidate.getDate() + 1);
    }
    return {
      time24,
      label: `${isTomorrow ? "Tomorrow" : "Today"}, ${label}`,
      iso: candidate.toISOString(),
    };
  });
}

export interface SquadTallyResult {
  vegCount: number;
  nonVegCount: number;
  vibeCounts: Record<VibeTag, number>;
  leadingVibe: VibeTag;
}

export function computeSquadTallies(
  members: Pick<SquadMemberView, "user_id" | "dietary_pref" | "vibe_vote">[],
  hostId: string,
  fallbackVibe: VibeTag
): SquadTallyResult {
  let vegCount = 0;
  let nonVegCount = 0;

  const vibeCounts: Record<VibeTag, number> = {
    "Chill Aesthetic Cafe": 0,
    "Boardgame & Coffee Spot": 0,
    "Rooftop Hangout": 0,
  };

  let hostVibe: VibeTag | null = null;

  for (const member of members) {
    if (member.dietary_pref === "NON_VEG") {
      nonVegCount += 1;
    } else {
      vegCount += 1;
    }

    if (member.vibe_vote && member.vibe_vote in vibeCounts) {
      vibeCounts[member.vibe_vote] += 1;
      if (member.user_id === hostId) {
        hostVibe = member.vibe_vote;
      }
    }
  }

  let maxVotes = -1;
  let leadingVibe: VibeTag = hostVibe ?? fallbackVibe;

  for (const vibe of VIBE_TAG_OPTIONS) {
    const count = vibeCounts[vibe];
    if (count > maxVotes) {
      maxVotes = count;
      leadingVibe = vibe;
    } else if (count === maxVotes && hostVibe === vibe) {
      leadingVibe = vibe;
    }
  }

  return {
    vegCount,
    nonVegCount,
    vibeCounts,
    leadingVibe,
  };
}

export function mapLobbyRpcError(rawMessage: string | undefined): string {
  const msg = (rawMessage ?? "").toUpperCase();
  if (msg.includes("ROOM_NOT_FOUND")) {
    return "Room not found. Double-check the MYST-XXXX code and try again.";
  }
  if (msg.includes("ROOM_FULL")) {
    return "This squad room is already full.";
  }
  if (msg.includes("ROOM_ALREADY_LOCKED")) {
    return "This squad room has already started matching or locked its Mystery Pass.";
  }
  if (msg.includes("STUDENT_NOT_VERIFIED")) {
    return "A verified college email is required to create or join a squad room.";
  }
  if (msg.includes("UNAUTHENTICATED")) {
    return "Your session expired. Please sign in again.";
  }
  return rawMessage || "Unable to complete room request. Please try again.";
}
