import { expect, test } from '@playwright/test';
import {
  API_URL,
  assertNoVenueLeak,
  matchTable,
  openSquad,
  payBoth,
  resetDemoStudents,
} from '../fixtures/squad_fixtures';

test.describe('Phase 9: full lifecycle and adversarial cases', () => {
  test.setTimeout(240_000);
  test.beforeAll(() => resetDemoStudents());

  test('access guards, zero spoilers, re-roll and reveal', async ({ browser, request }) => {
    const squad = await openSquad(browser, async ({ roomCode, asFriend }) => {
      const outsider = await asFriend('GET', `/api/squads/${roomCode}`);
      expect(outsider.status).toBe(403);
      expect(outsider.body.error.code).toBe('NOT_A_SQUAD_MEMBER');
    });
    const { host, friend, roomCode } = squad;
    try {
      expect((await request.get(`${API_URL}/api/squads/${roomCode}`)).status()).toBe(401);
      const nonHost = await squad.asFriend('POST', `/api/squads/${roomCode}/match`);
      expect(nonHost.status).toBe(403);
      expect(nonHost.body.error.code).toBe('ONLY_HOST_CAN_MATCH');

      await matchTable(squad);
      await payBoth(squad);

      const before = (await squad.asFriend('GET', `/api/squads/${roomCode}`)).body;
      expect(before.revealed_pass).toBeNull();
      const firstToken = before.mystery_match.mystery_token;

      await host.getByTestId('reroll-btn').click();
      await host.getByTestId('reroll-confirm-btn').click();
      // The button is also disabled mid-request, so wait for the spent-token label.
      await expect(host.getByTestId('reroll-btn')).toContainText('0 Monthly Re-Rolls Left', { timeout: 40_000 });
      const afterReroll = (await squad.asFriend('GET', `/api/squads/${roomCode}`)).body;
      expect(afterReroll.mystery_match.mystery_token).not.toBe(firstToken);
      expect(afterReroll.revealed_pass).toBeNull();

      await host.getByTestId('time-warp-btn').click();
      for (const page of [host, friend]) {
        await expect(page.getByTestId('revealed-venue-card')).toBeVisible({ timeout: 40_000 });
      }
      const revealed = (await squad.asFriend('GET', `/api/squads/${roomCode}`)).body.revealed_pass;
      // The sealed payload read before the reveal must not have named the venue.
      assertNoVenueLeak(afterReroll, [revealed.venue.name, revealed.venue.address]);

      await friend.reload();
      await expect(friend.getByTestId('revealed-venue-card')).toBeVisible({ timeout: 20_000 });
    } finally {
      await squad.close();
    }
  });
});
