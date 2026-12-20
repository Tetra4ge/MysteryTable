import { execSync } from 'node:child_process';
import path from 'node:path';
import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';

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
  coimbatorePeelamedu: {
    campusId: 'cbe-peelamedu',
    name: 'Peelamedu / Hope College (Coimbatore)',
    lat: 11.0246,
    lng: 77.0028,
  },
  coimbatoreRspuram: {
    campusId: 'cbe-rspuram',
    name: 'RS Puram / Race Course (Coimbatore)',
    lat: 11.0072,
    lng: 76.9516,
  },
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

/** Re-seed the demo students, which also restores their monthly Re-Roll token. */
export function resetDemoStudents(): void {
  execSync('uv run python scripts/seed_test_students.py', {
    cwd: path.resolve(__dirname, '../../backend'),
    stdio: 'ignore',
  });
}

export interface Squad {
  host: Page;
  friend: Page;
  roomCode: string;
  contexts: BrowserContext[];
  /** API helpers that reuse each student's real session token. */
  asHost: (method: string, path: string) => Promise<{ status: number; body: any }>;
  asFriend: (method: string, path: string) => Promise<{ status: number; body: any }>;
  close: () => Promise<void>;
}

async function apiClientFor(page: Page) {
  // Supabase calls carry an authorization header too, so match the backend's port.
  const apiPort = new URL(API_URL).port;
  const request = await page.waitForRequest(
    (r) => new URL(r.url()).port === apiPort && Boolean(r.headers()['authorization']),
    { timeout: 20_000 },
  );
  const authorization = request.headers()['authorization'];
  return async (method: string, apiPath: string) => {
    const res = await page.request.fetch(`${API_URL}${apiPath}`, {
      method,
      headers: { authorization },
      timeout: 40_000,
    });
    return { status: res.status(), body: await res.json() };
  };
}

async function signIn(page: Page, who: 'a' | 'b', target: string) {
  await page.goto(target);
  await page.getByTestId(`demo-login-student-${who}`).click();
}

/** Host creates a two-person room and the friend joins it from the invite link. */
export async function openSquad(
  browser: Browser,
  beforeJoin?: (squad: Pick<Squad, 'roomCode' | 'asFriend'>) => Promise<void>,
): Promise<Squad> {
  const contexts = [await browser.newContext(), await browser.newContext()];
  const [host, friend] = [await contexts[0].newPage(), await contexts[1].newPage()];

  const hostApi = apiClientFor(host);
  await signIn(host, 'a', `${DASHBOARD_URL}/login`);
  await host.waitForURL(`${DASHBOARD_URL}/lobby`);
  await host.getByTestId('squad-size-2').click();
  await host.getByTestId('create-squad-submit').click();
  await host.waitForURL(/\/squad\/MYST-[A-Z0-9]{4}$/);
  const roomUrl = host.url();
  const roomCode = roomUrl.split('/').pop()!;

  const friendApi = apiClientFor(friend);
  await signIn(friend, 'b', roomUrl);
  await friend.waitForURL(roomUrl);
  await expect(friend.getByTestId('join-invite-card')).toBeVisible();
  const asFriend = await friendApi;
  await beforeJoin?.({ roomCode, asFriend });
  await friend.getByTestId('invite-dietary-nonveg').click();
  await friend.getByTestId('join-squad-confirm').click();
  await expect(friend.getByTestId('squad-lobby')).toBeVisible();

  return {
    host,
    friend,
    roomCode,
    contexts,
    asHost: await hostApi,
    asFriend,
    close: async () => {
      await Promise.all(contexts.map((c) => c.close()));
    },
  };
}

export async function matchTable({ host, friend }: Squad) {
  await host.getByTestId('find-mystery-table-btn').click();
  await expect(host.getByTestId('mystery-clues-card')).toBeVisible({ timeout: 40_000 });
  await expect(friend.getByTestId('mystery-clues-card')).toBeVisible({ timeout: 20_000 });
}

export async function payShare(page: Page) {
  await page.getByTestId('open-checkout-btn').click();
  await page.getByTestId('confirm-pay-btn').click();
  await expect(page.getByTestId('pass-checkout-modal')).toBeHidden({ timeout: 20_000 });
}

export async function payBoth({ host, friend }: Squad) {
  await payShare(host);
  await expect(friend.getByTestId('payment-progress')).toContainText('1 / 2 Paid', { timeout: 15_000 });
  await payShare(friend);
  for (const page of [host, friend]) {
    await expect(page.getByTestId('countdown-timer')).toBeVisible({ timeout: 20_000 });
  }
}
