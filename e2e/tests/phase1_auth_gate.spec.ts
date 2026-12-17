import { expect, test } from "@playwright/test";
import { API_URL, DASHBOARD_URL } from "../fixtures/squad_fixtures";

test.describe("Phase 1: Student Authentication, Campus Gate & Route Protection", () => {
  test("1. Unauthenticated requests to /lobby and /squad/* redirect to /login with ?next=", async ({
    page,
  }) => {
    await page.context().clearCookies();

    await page.goto(`${DASHBOARD_URL}/lobby`);
    await page.waitForURL(/\/login\?next=%2Flobby/);
    expect(page.url()).toContain("/login?next=%2Flobby");

    await page.goto(`${DASHBOARD_URL}/squad/MYST-1234`);
    await page.waitForURL(/\/login\?next=%2Fsquad%2FMYST-1234/);
    expect(page.url()).toContain("/login?next=%2Fsquad%2FMYST-1234");
  });

  test("2. Non-academic email is blocked by client-side Campus Gate validation", async ({
    page,
  }) => {
    await page.goto(`${DASHBOARD_URL}/login`);

    await page.fill("#college-email", "random@gmail.com");
    await page.click('button[type="submit"]');

    const errorBanner = page.getByTestId("login-error-banner");
    await expect(errorBanner).toBeVisible();
    await expect(errorBanner).toContainText("verified college email");
    await expect(page.locator("#otp-code")).toHaveCount(0);
  });

  test("3. Student login preserves ?next= deep-link and displays verified pill", async ({
    page,
  }) => {
    await page.context().clearCookies();

    await page.goto(`${DASHBOARD_URL}/squad/MYST-9999`);
    await page.waitForURL(/\/login\?next=%2Fsquad%2FMYST-9999/);

    const demoBtn = page.getByTestId("demo-login-student-a");
    await expect(demoBtn).toBeVisible();
    await demoBtn.click();

    await page.waitForURL(`${DASHBOARD_URL}/squad/MYST-9999`);
    await expect(page.getByTestId("squad-room-page")).toContainText("MYST-9999");
    await expect(page.getByTestId("verified-student-pill")).toBeVisible();
  });

  test("4. Session persists across hard reload on /lobby and /auth/me returns 200", async ({
    page,
  }) => {
    await page.goto(`${DASHBOARD_URL}/login`);
    await page.getByTestId("demo-login-student-a").click();
    await page.waitForURL(`${DASHBOARD_URL}/lobby`);

    const authMePromise = page.waitForResponse(
      (res) => res.url().endsWith("/auth/me") && res.request().method() === "GET"
    );
    await page.reload();
    const authMeResponse = await authMePromise;

    expect(authMeResponse.status()).toBe(200);
    expect(page.url()).toContain("/lobby");
    await expect(page.getByTestId("verified-student-pill")).toBeVisible();
  });

  test("5. FastAPI /auth/me enforces zero-trust JWT verification (401 on missing/invalid)", async ({
    request,
  }) => {
    const noAuthRes = await request.get(`${API_URL}/auth/me`);
    expect(noAuthRes.status()).toBe(401);

    const invalidAuthRes = await request.get(`${API_URL}/auth/me`, {
      headers: {
        Authorization: "Bearer invalid.token.here",
      },
    });
    expect(invalidAuthRes.status()).toBe(401);
  });

  test("6. Sign Out clears session cookies and revokes access to /lobby", async ({
    page,
  }) => {
    await page.goto(`${DASHBOARD_URL}/login`);
    await page.getByTestId("demo-login-student-a").click();
    await page.waitForURL(`${DASHBOARD_URL}/lobby`);

    await page.getByTestId("sign-out-btn").click();
    await page.waitForURL(`${DASHBOARD_URL}/`);

    await page.goto(`${DASHBOARD_URL}/lobby`);
    await page.waitForURL(/\/login\?next=%2Flobby/);
  });
});
