import { expect, test } from "@playwright/test";
import { DASHBOARD_URL } from "../fixtures/squad_fixtures";

test.describe("Phase 5: Per-Head Pass Checkout, 15-Min Hold & Re-Roll Guardrails", () => {
  test.setTimeout(90_000);

  test("Two-browser per-head checkout transitions PAYMENT_HOLD -> MYSTERY_LOCKED and supports pre-T-45 Re-Roll", async ({
    browser,
  }) => {
    const contextA = await browser.newContext();
    const contextB = await browser.newContext();
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    try {
      // 1. Browser A (Host): Sign in & create a 2-person ₹199 room
      await pageA.goto(`${DASHBOARD_URL}/login`);
      await pageA.getByTestId("demo-login-student-a").click();
      await pageA.waitForURL(`${DASHBOARD_URL}/lobby`);

      await pageA.getByTestId("squad-size-2").click();
      await pageA.getByTestId("budget-tier-199").click();
      await pageA.getByTestId("create-vibe-Chill Aesthetic Cafe").click();
      await pageA.getByTestId("create-dietary-veg").click();
      await pageA.getByTestId("create-squad-submit").click();

      await pageA.waitForURL(/\/squad\/MYST-[A-Z0-9]{4}$/);
      const roomUrl = pageA.url();
      const roomCode = roomUrl.split("/").pop()!;

      // 2. Browser B (Friend): Join via invite link
      await pageB.goto(roomUrl);
      await pageB.waitForURL(new RegExp(`/login\\?next=%2Fsquad%2F${roomCode}`));
      await pageB.getByTestId("demo-login-student-b").click();
      await pageB.waitForURL(roomUrl);

      await expect(pageB.getByTestId("join-invite-card")).toBeVisible();
      await pageB.getByTestId("invite-dietary-nonveg").click();
      await pageB.getByTestId("join-squad-confirm").click();
      await expect(pageB.getByTestId("squad-lobby")).toBeVisible();

      // 3. Host triggers Yield Match
      await pageA.getByTestId("find-mystery-table-btn").click();
      await expect(pageA.getByTestId("mystery-clues-card")).toBeVisible({ timeout: 25_000 });
      await expect(pageB.getByTestId("mystery-clues-card")).toBeVisible({ timeout: 15_000 });

      // 4. Student A locks ₹199 share -> both browsers reflect 1 / 2 Paid + PAYMENT_HOLD
      await pageA.getByTestId("open-checkout-btn").click();
      await expect(pageA.getByTestId("pass-checkout-modal")).toBeVisible();
      await pageA.getByTestId("confirm-pay-btn").click();

      await expect(pageA.getByTestId("my-share-locked-badge")).toBeVisible({ timeout: 10_000 });
      await expect(pageA.getByTestId("payment-progress")).toContainText("1 / 2 Paid");
      await expect(pageB.getByTestId("payment-progress")).toContainText("1 / 2 Paid", {
        timeout: 10_000,
      });

      // 5. Student B locks ₹199 share -> both browsers transition to MYSTERY_LOCKED (2 / 2 Paid)
      await pageB.getByTestId("open-checkout-btn").click();
      await expect(pageB.getByTestId("pass-checkout-modal")).toBeVisible();
      await pageB.getByTestId("confirm-pay-btn").click();

      await expect(pageA.getByTestId("payment-progress")).toContainText(
        "2 / 2 Paid — Mystery Pass Locked!",
        { timeout: 10_000 }
      );
      await expect(pageB.getByTestId("payment-progress")).toContainText(
        "2 / 2 Paid — Mystery Pass Locked!",
        { timeout: 10_000 }
      );

      // 6. Pre-T-45 Monthly Re-Roll: Student A spends 1 free token
      const rerollBtn = pageA.getByTestId("reroll-btn");
      await expect(rerollBtn).toBeEnabled();
      await rerollBtn.click();
      await expect(pageA.getByTestId("reroll-confirm-popover")).toBeVisible();
      await pageA.getByTestId("reroll-confirm-btn").click();

      await expect(pageA.getByTestId("reroll-btn")).toContainText("0 Monthly Re-Rolls Left", {
        timeout: 25_000,
      });
      await expect(pageA.getByTestId("reroll-btn")).toBeDisabled();
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });
});
