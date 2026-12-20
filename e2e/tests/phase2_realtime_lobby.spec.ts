import { expect, test } from "@playwright/test";
import { DASHBOARD_URL } from "../fixtures/squad_fixtures";

test.describe("Phase 2: Squad Lobby, Room Creation & Realtime Multiplayer Voting", () => {
  test("1. Host creates a squad room on /lobby with Re-Roll token visibility", async ({
    page,
  }) => {
    await page.goto(`${DASHBOARD_URL}/login`);
    await page.getByTestId("demo-login-student-a").click();
    await page.waitForURL(`${DASHBOARD_URL}/lobby`);

    await expect(page.getByTestId("reroll-token-badge")).toContainText("1 / 1 Free");

    await page.getByTestId("lobby-campus-select").selectOption("cbe-peelamedu");
    await page.getByTestId("squad-size-4").click();
    await page.getByTestId("budget-tier-199").click();
    await page.getByTestId("create-vibe-Chill Aesthetic Cafe").click();
    await page.getByTestId("create-dietary-veg").click();
    await page.getByTestId("create-squad-submit").click();

    await page.waitForURL(/\/squad\/MYST-[A-Z0-9]{4}$/);
    await expect(page.getByTestId("squad-lobby")).toBeVisible();
    await expect(page.getByTestId("squad-lobby")).toContainText("Peelamedu / Hope College");
    await expect(page.getByTestId("dietary-tally")).toContainText("1 Veg");
    await expect(page.getByTestId("dietary-tally")).toContainText("0 Non-Veg");
    await expect(page.getByTestId("dietary-tally")).toContainText("1 / 4 Joined");
  });

  test("2 & 3. Two-browser invite join, online presence, dietary & vibe vote realtime sync", async ({
    browser,
  }) => {
    const contextA = await browser.newContext();
    const contextB = await browser.newContext();
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    try {
      // Browser A (Host): Sign in and create room
      await pageA.goto(`${DASHBOARD_URL}/login`);
      await pageA.getByTestId("demo-login-student-a").click();
      await pageA.waitForURL(`${DASHBOARD_URL}/lobby`);

      await pageA.getByTestId("squad-size-4").click();
      await pageA.getByTestId("budget-tier-199").click();
      await pageA.getByTestId("create-dietary-veg").click();
      await pageA.getByTestId("create-squad-submit").click();

      await pageA.waitForURL(/\/squad\/MYST-[A-Z0-9]{4}$/);
      const roomUrl = pageA.url();
      const roomCode = roomUrl.split("/").pop()!;

      // Browser B (Friend): Open invite URL unauthenticated -> redirect -> sign in -> join as NON_VEG
      await pageB.goto(roomUrl);
      await pageB.waitForURL(new RegExp(`/login\\?next=%2Fsquad%2F${roomCode}`));

      await pageB.getByTestId("demo-login-student-b").click();
      await pageB.waitForURL(roomUrl);

      await expect(pageB.getByTestId("join-invite-card")).toBeVisible();
      await pageB.getByTestId("invite-dietary-nonveg").click();
      await pageB.getByTestId("join-squad-confirm").click();

      await expect(pageB.getByTestId("squad-lobby")).toBeVisible();

      // Verify both browsers reflect 2/4 joined & 1 Veg • 1 Non-Veg without reloading pageA
      await expect(pageB.getByTestId("dietary-tally")).toContainText("2 / 4 Joined");
      await expect(pageA.getByTestId("dietary-tally")).toContainText("2 / 4 Joined", {
        timeout: 8000,
      });
      await expect(pageA.getByTestId("dietary-tally")).toContainText("1 Veg");
      await expect(pageA.getByTestId("dietary-tally")).toContainText("1 Non-Veg");
      await expect(pageA.getByTestId("squad-member-row")).toHaveCount(2);
      const studentBRowOnA = pageA
        .getByTestId("squad-member-row")
        .filter({ hasText: "Student B" });
      await expect(studentBRowOnA.getByTestId("online-dot")).toBeVisible({
        timeout: 8000,
      });
      await expect(pageA.getByTestId("online-dot")).toHaveCount(2);

      // Test 3: Browser B toggles dietary to VEG and votes Boardgame & Coffee Spot
      await pageB.getByTestId("dietary-toggle-veg").click();
      await pageB.getByTestId("vibe-vote-boardgame-coffee-spot").click();

      await expect(pageA.getByTestId("dietary-tally")).toContainText("2 Veg", {
        timeout: 8000,
      });
      await expect(pageA.getByTestId("dietary-tally")).toContainText("0 Non-Veg");
      await expect(
        pageA.getByTestId("vibe-vote-boardgame-coffee-spot")
      ).toContainText("Boardgame & Coffee Spot (1)");

      // Closing Browser B removes Student B's online presence dot on Browser A
      await contextB.close();
      await expect(studentBRowOnA.getByTestId("online-dot")).toHaveCount(0, {
        timeout: 10000,
      });
    } finally {
      await contextA.close();
      await contextB.close().catch(() => {});
    }
  });

  test("4. Invalid room code displays clean Room not found error on /lobby", async ({
    page,
  }) => {
    await page.goto(`${DASHBOARD_URL}/login`);
    await page.getByTestId("demo-login-student-a").click();
    await page.waitForURL(`${DASHBOARD_URL}/lobby`);

    await page.getByTestId("join-room-code-input").fill("MYST-0000");
    await page.getByTestId("join-room-submit").click();

    const errorBanner = page.getByTestId("join-room-error");
    await expect(errorBanner).toBeVisible();
    await expect(errorBanner).toContainText("Room not found");
  });
});
