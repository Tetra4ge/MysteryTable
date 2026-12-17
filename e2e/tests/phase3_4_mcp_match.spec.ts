import { expect, test } from "@playwright/test";
import {
  API_URL,
  DASHBOARD_URL,
  assertNoVenueLeak,
} from "../fixtures/squad_fixtures";

const KNOWN_VENUE_IDENTIFIERS = [
  "Baci Baci Osteria",
  "The Kenko Life",
  "Chelvies",
  "Fast Coffee",
  "Fresh Pressery",
  "Coffee Brewery",
  "Caramelts",
  "Dialogues",
  "Biergarten",
  "Third Wave",
  "12.9339314",
  "77.6262305",
  "12.937642",
  "77.62443",
];

test.describe("Phase 3 & 4: Swiggy MCP Yield Match & Zero-Spoiler Clue Sync", () => {
  test("Host triggers /match, both browsers receive masked clues, and payloads leak zero venue identity", async ({
    browser,
    request,
  }) => {
    const contextA = await browser.newContext();
    const contextB = await browser.newContext();
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    try {
      // 1. Browser A (Host): Sign in & create a 4-person ₹199 room
      await pageA.goto(`${DASHBOARD_URL}/login`);
      await pageA.getByTestId("demo-login-student-a").click();
      await pageA.waitForURL(`${DASHBOARD_URL}/lobby`);

      await pageA.getByTestId("squad-size-4").click();
      await pageA.getByTestId("budget-tier-199").click();
      await pageA.getByTestId("create-vibe-Chill Aesthetic Cafe").click();
      await pageA.getByTestId("create-dietary-veg").click();
      await pageA.getByTestId("create-squad-submit").click();

      await pageA.waitForURL(/\/squad\/MYST-[A-Z0-9]{4}$/);
      const roomUrl = pageA.url();
      const roomCode = roomUrl.split("/").pop()!;

      // 2. Browser B (Friend): Authenticate via invite link and capture Student B Bearer JWT
      const authMeReqPromise = pageB.waitForRequest(
        (req) =>
          req.url().includes("/auth/me") && Boolean(req.headers()["authorization"]),
        { timeout: 15_000 }
      );

      await pageB.goto(roomUrl);
      await pageB.waitForURL(new RegExp(`/login\\?next=%2Fsquad%2F${roomCode}`));
      await pageB.getByTestId("demo-login-student-b").click();
      await pageB.waitForURL(roomUrl);

      const authMeReq = await authMeReqPromise;
      const studentBAuthHeader = authMeReq.headers()["authorization"];
      expect(studentBAuthHeader).toMatch(/^Bearer /);

      await expect(pageB.getByTestId("join-invite-card")).toBeVisible();
      await pageB.getByTestId("invite-dietary-nonveg").click();
      await pageB.getByTestId("join-squad-confirm").click();
      await expect(pageB.getByTestId("squad-lobby")).toBeVisible();
      await expect(pageA.getByTestId("dietary-tally")).toContainText("2 / 4 Joined", {
        timeout: 10_000,
      });

      // 3. Non-host permission guard: Student B cannot call POST /match directly
      const nonHostResp = await request.post(
        `${API_URL}/api/squads/${roomCode}/match`,
        {
          headers: { Authorization: studentBAuthHeader },
        }
      );
      expect(nonHostResp.status()).toBe(403);
      const nonHostBody = await nonHostResp.json();
      expect(nonHostBody.error?.code).toBe("ONLY_HOST_CAN_MATCH");

      // 4. Host triggers live yield match and intercepts network responses
      const matchRespPromise = pageA.waitForResponse(
        (res) =>
          res.url().includes(`/api/squads/${roomCode}/match`) &&
          res.request().method() === "POST",
        { timeout: 30_000 }
      );
      const stateSyncBPromise = pageB.waitForResponse(
        (res) =>
          res.url().includes(`/api/squads/${roomCode}`) &&
          res.request().method() === "GET",
        { timeout: 20_000 }
      );

      await expect(pageA.getByTestId("find-mystery-table-btn")).toBeEnabled();
      await pageA.getByTestId("find-mystery-table-btn").click();

      const matchResp = await matchRespPromise;
      expect(matchResp.status()).toBe(200);
      const matchBody = await matchResp.json();

      // Zero-spoiler payload verification on POST /match
      expect(matchBody.status).toBe("YIELD_MATCHED");
      expect(matchBody.revealed_pass).toBeNull();
      expect(matchBody.mystery_match?.mystery_token).toMatch(/^mtok_/);
      expect(matchBody.mystery_match?.is_revealed).toBe(false);
      expect(matchBody.mystery_match?.clues?.length).toBeGreaterThanOrEqual(2);
      expect(matchBody.mystery_match?.blurred_zone?.radius_meters).toBe(950);
      assertNoVenueLeak(matchBody, KNOWN_VENUE_IDENTIFIERS);

      // Verify both browsers render the sealed Mystery Clues Card in real time
      await expect(pageA.getByTestId("mystery-clues-card")).toBeVisible({
        timeout: 15_000,
      });
      await expect(pageA.getByTestId("mystery-clues-card")).toContainText(
        "All-Inclusive ₹199/head"
      );

      const syncRespB = await stateSyncBPromise;
      expect(syncRespB.status()).toBe(200);
      const syncBodyB = await syncRespB.json();
      expect(syncBodyB.revealed_pass).toBeNull();
      assertNoVenueLeak(syncBodyB, KNOWN_VENUE_IDENTIFIERS);

      await expect(pageB.getByTestId("mystery-clues-card")).toBeVisible({
        timeout: 15_000,
      });
      await expect(pageB.getByTestId("mystery-clues-card")).toContainText(
        matchBody.mystery_match.mystery_token
      );

      // 5. Persistence across reload on Browser B
      await pageB.reload();
      await expect(pageB.getByTestId("mystery-clues-card")).toBeVisible({
        timeout: 15_000,
      });
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });
});
