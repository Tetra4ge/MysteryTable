import { expect, test } from '@playwright/test';
import { API_URL } from '../fixtures/squad_fixtures';

test.describe('Phase 0: Dashboard -> FastAPI /health -> Supabase Smoke Check', () => {
  test('Direct FastAPI /health endpoint reports ok and connected Supabase squad_rooms schema', async ({
    request,
  }) => {
    const response = await request.get(`${API_URL}/health`);
    expect(response.status(), 'Expected FastAPI /health to return HTTP 200').toBe(200);

    const body = await response.json();
    expect(body.status).toBe('ok');
    expect(body.service).toBe('mysterytable-api');
    expect(body.checks).toBeDefined();

    // Confirms Supabase connection and that squad_rooms table exists (no schema error)
    expect(body.checks.supabase_db).toBeDefined();
    expect(body.checks.supabase_db.status).toBe('connected');
    expect(typeof body.checks.supabase_db.latency_ms).toBe('number');
    expect(body.checks.supabase_db.detail).toBeUndefined();

    expect(body.checks.mcp_config).toBeDefined();
    expect(body.checks.llm_config).toBeDefined();
  });

  test('Dashboard renders MysteryTable branding and receives live Connected status from /health', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto('/');

    await expect(page.getByText(/MysteryTable/i).first()).toBeVisible();

    await page.getByRole('button', { name: /System Diagnostics/i }).click();
    const healthBadge = page.getByTestId('system-health-badge');
    await expect(healthBadge).toBeVisible();
    await expect(healthBadge).toContainText(/Connected/i, { timeout: 10_000 });

    expect(consoleErrors, `Unexpected browser console errors: ${consoleErrors.join('; ')}`).toEqual(
      [],
    );
    expect(pageErrors, `Unexpected uncaught page errors: ${pageErrors.join('; ')}`).toEqual([]);
  });
});
