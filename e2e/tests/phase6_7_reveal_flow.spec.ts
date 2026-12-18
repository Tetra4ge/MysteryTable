import { expect, test } from '@playwright/test';
import { matchTable, openSquad, payBoth, resetDemoStudents } from '../fixtures/squad_fixtures';

test.describe('Phases 6 & 7: countdown, map, synchronized reveal, QR and Scenes', () => {
  test.setTimeout(180_000);
  test.beforeAll(() => resetDemoStudents());

  test('both browsers go from blurred zone to unveiled pass', async ({ browser }) => {
    const squad = await openSquad(browser);
    const { host, friend, roomCode } = squad;
    try {
      await matchTable(squad);
      await payBoth(squad);

      for (const page of [host, friend]) {
        const zone = page.getByTestId('blurred-radius-map');
        await expect(zone.locator('.leaflet-container')).toBeVisible();
        await expect(zone.locator('path.leaflet-interactive').first()).toBeAttached();
        await expect(page.getByTestId('revealed-pin-map')).toHaveCount(0);
        await expect(page.getByTestId('qr-redemption-pass')).toHaveCount(0);
      }

      await host.getByTestId('time-warp-btn').click();

      for (const page of [host, friend]) {
        await expect(page.getByTestId('revealed-venue-card')).toBeVisible({ timeout: 40_000 });
        await expect(page.getByTestId('qr-redemption-pass').locator('svg')).toBeVisible();
        await expect(page.getByTestId('qr-redemption-pass')).toContainText('PAID IN FULL');
        await expect(page.getByTestId('revealed-pin-map').locator('.leaflet-container')).toBeVisible();
        await expect(page.getByTestId('directions-link')).toHaveAttribute('href', /google\.com\/maps/);
        await expect(page.getByTestId('scenes-cross-sell-card')).toBeVisible();
        // CARTO's keyless tiles now come back watermarked "API KEY REQUIRED".
        await expect(page.getByTestId('revealed-pin-map').locator('img.leaflet-tile').first())
          .toHaveAttribute('src', /tile\.openstreetmap\.org/);
        await expect(page.getByTestId('find-mystery-table-btn')).toHaveCount(0);
      }

      await friend.setViewportSize({ width: 390, height: 844 });
      expect(await friend.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(390);

      await host.reload();
      await expect(host.getByTestId('revealed-venue-card')).toBeVisible({ timeout: 20_000 });

      for (const action of ['reroll', 'cancel']) {
        const res = await squad.asHost('POST', `/api/squads/${roomCode}/${action}`);
        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe('POST_REVEAL_LOCKED');
      }
    } finally {
      await squad.close();
    }
  });
});
