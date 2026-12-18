import { expect, test } from '@playwright/test';
import { matchTable, openSquad, payBoth, resetDemoStudents } from '../fixtures/squad_fixtures';

test.describe('Phase 8: Swiggy MCP trace drawer', () => {
  test.setTimeout(180_000);
  test.beforeAll(() => resetDemoStudents());

  test('tool calls appear live from match through reveal', async ({ browser }) => {
    const squad = await openSquad(browser);
    const { host } = squad;
    try {
      await host.getByTestId('toggle-trace-drawer-btn').click();
      const drawer = host.getByTestId('mcp-trace-drawer');
      await expect(drawer.getByTestId('mcp-trace-summary')).toContainText('0 Tool Calls');

      await matchTable(squad);

      // In the 440px column the roster and preferences must stack, not squeeze side by side.
      const roster = await host.getByRole('heading', { name: 'Live Squad Roster' }).boundingBox();
      const prefs = await host.getByRole('heading', { name: 'Your Preferences' }).boundingBox();
      expect(prefs!.y).toBeGreaterThan(roster!.y + 50);

      const steps = drawer.getByTestId('mcp-trace-step');
      for (const tool of ['search_restaurants_dineout', 'get_restaurant_details', 'get_available_slots']) {
        await expect(steps.filter({ hasText: tool }).first()).toBeVisible({ timeout: 20_000 });
      }
      await steps.first().getByRole('button').first().click();
      await expect(steps.first().locator('pre')).toHaveCount(2);

      await drawer.getByTestId('trace-tab-diff').click();
      await expect(drawer.getByTestId('redaction-diff-panel')).toContainText('address');
      await drawer.getByTestId('trace-tab-calls').click();

      await payBoth(squad);
      await host.getByTestId('time-warp-btn').click();
      await expect(steps.filter({ hasText: 'discover_events' })).toBeVisible({ timeout: 40_000 });
    } finally {
      await squad.close();
    }
  });
});
