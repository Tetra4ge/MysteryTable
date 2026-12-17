export const DASHBOARD_URL = process.env.DASHBOARD_URL || 'http://localhost:3000';
export const API_URL = process.env.API_URL || 'http://localhost:8000';

export const TEST_STUDENTS = {
  host: {
    email: process.env.TEST_STUDENT_A_EMAIL || 'student.a@campus.ac.in',
    password: process.env.TEST_STUDENT_PASSWORD || 'MysteryDemoPass123!',
    label: 'Student A',
  },
  friend: {
    email: process.env.TEST_STUDENT_B_EMAIL || 'student.b@campus.ac.in',
    password: process.env.TEST_STUDENT_PASSWORD || 'MysteryDemoPass123!',
    label: 'Student B',
  },
} as const;

export const CAMPUS_COORDS = {
  koramangala: {
    campusId: 'blr-koramangala',
    name: 'Koramangala Campus Hub',
    lat: 12.9352,
    lng: 77.6245,
  },
  hsr: {
    campusId: 'blr-hsr',
    name: 'HSR Layout Campus Hub',
    lat: 12.9116,
    lng: 77.6474,
  },
  northCampus: {
    campusId: 'del-north-campus',
    name: 'North Campus Hub',
    lat: 28.688,
    lng: 77.2111,
  },
} as const;

export const BUDGET_TIERS = [199, 299, 399] as const;

export const VIBE_TAGS = [
  'Chill Aesthetic Cafe',
  'Boardgame & Coffee Spot',
  'Rooftop Hangout',
] as const;

export const SAMPLE_SQUAD_VOTES = {
  host: {
    dietaryPref: 'VEG' as const,
    vibeVote: 'Chill Aesthetic Cafe' as const,
    budgetTierInr: 199 as const,
    squadSize: 4,
    slotLabel: '4:00 PM',
  },
  friend: {
    dietaryPref: 'NON_VEG' as const,
    vibeVote: 'Boardgame & Coffee Spot' as const,
  },
} as const;

/**
 * Ensures serialized API payloads prior to T-45 do not leak forbidden restaurant identifiers.
 */
export function assertNoVenueLeak(payload: unknown, forbiddenTokens: string[]): void {
  const serialized = JSON.stringify(payload).toLowerCase();
  for (const token of forbiddenTokens) {
    const normalized = token.trim().toLowerCase();
    if (normalized.length >= 4 && serialized.includes(normalized)) {
      throw new Error(`Spoiler leak detected: forbidden token "${token}" found in payload`);
    }
  }
}
