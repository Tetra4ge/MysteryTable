const { chromium } = require(process.argv[2] + '/node_modules/@playwright/test');
const fs = require('fs');
const out = process.argv[3], U = 'http://localhost:3000';
(async () => {
  const browser = await chromium.launch();
  const mk = async (w) => {
    const t = Date.now();
    const ctx = await browser.newContext({ viewport: { width: w, height: 1080 }, recordVideo: { dir: out, size: { width: w, height: 1080 } } });
    return { ctx, page: await ctx.newPage(), t };
  };
  const h = await mk(1248), f = await mk(672);
  const a = h.page, b = f.page, id = (p, x) => p.getByTestId(x);
  const see = (p, x, ms = 45000) => id(p, x).waitFor({ state: 'visible', timeout: ms });
  const wait = (ms) => a.waitForTimeout(ms);
  let text = '';
  const caption = async (s) => { text = s ?? text; await a.evaluate((v) => {
    let e = document.getElementById('cap');
    if (!e) { e = document.createElement('div'); e.id = 'cap'; document.body.appendChild(e);
      e.style.cssText = 'position:fixed;left:24px;right:24px;bottom:24px;z-index:99999;background:#000e;color:#fff;font:600 28px/1.35 system-ui;padding:18px 24px;border-radius:10px;border-left:6px solid #E86A28;pointer-events:none'; }
    e.textContent = v; }, text); };
  const shot = async (name) => { await a.evaluate(() => { const e = document.getElementById('cap'); if (e) e.style.display = 'none'; });
    await a.screenshot({ path: `${out}/${name}.png` }); await a.evaluate(() => { const e = document.getElementById('cap'); if (e) e.style.display = ''; }); };
  const show = (p, x) => id(p, x).evaluate((e) => e.scrollIntoView({ behavior: 'smooth', block: 'center' })).catch(() => {});

  await a.goto(U + '/login'); await b.goto(U + '/login');
  await see(a, 'demo-login-student-a'); const start = Date.now();
  await caption('Students order in; cafes sit empty all afternoon. Swiggy MysteryTable fills those tables.');
  await wait(3500);
  await id(a, 'demo-login-student-a').click(); await a.waitForURL(U + '/lobby');
  await id(a, 'squad-size-2').click(); await caption('The host creates a 2-person, ₹199 all-inclusive room.');
  await id(a, 'budget-tier-199').click(); await wait(2500);
  await id(a, 'create-squad-submit').click(); await a.waitForURL(/squad\/MYST-/);
  const url = a.url();
  await caption('A friend joins from one link. Diet and vibe votes sync live.');
  await b.goto(url); await id(b, 'demo-login-student-b').click(); await see(b, 'join-invite-card');
  await id(b, 'invite-dietary-nonveg').click(); await id(b, 'join-squad-confirm').click(); await see(b, 'squad-lobby');
  await see(a, 'find-mystery-table-btn'); await wait(2500); await shot('1-lobby');
  await caption('The host asks for a table: Swiggy Dineout search, slots, then an AI-built combo.');
  await id(a, 'toggle-trace-drawer-btn').click();
  await id(a, 'find-mystery-table-btn').click();
  await see(a, 'mystery-clues-card'); await see(b, 'mystery-clues-card'); await show(a, 'mystery-clues-card');
  await caption('Only clues reach the browser. The venue name stays sealed until 45 minutes before.'); await wait(5000);
  await shot('2-match');
  await a.getByText('Zero-Spoiler Redaction Diff').click().catch(() => {});
  await caption('Developer view: what Swiggy returned, next to what students are allowed to see.'); await wait(6000);
  await id(a, 'toggle-trace-drawer-btn').click();
  await caption('Each friend prepays their own share (simulated payment). No bill to split.');
  for (const p of [a, b]) { await id(p, 'open-checkout-btn').click(); await wait(1200); await id(p, 'confirm-pay-btn').click(); await id(p, 'pass-checkout-modal').waitFor({ state: 'hidden' }); }
  await see(a, 'countdown-timer'); await see(b, 'countdown-timer');
  await show(a, 'countdown-timer'); await show(b, 'countdown-timer'); await caption('Table locked. A countdown and a blurred zone, not a pin.'); await wait(5000);
  await shot('3-locked');
  await caption('Not feeling it? One free re-roll a month, before the reveal.');
  await show(a, 'reroll-btn'); await id(a, 'reroll-btn').click(); await wait(1000); await id(a, 'reroll-confirm-btn').click();
  await a.getByTestId('reroll-btn').filter({ hasText: '0 Monthly' }).waitFor({ timeout: 45000 }); await wait(3000);
  await caption('Demo time-warp to 45 minutes before the slot. Both screens flip together.');
  await show(a, 'time-warp-btn'); await wait(1200); await id(a, 'time-warp-btn').click();
  await see(a, 'revealed-venue-card'); await see(b, 'revealed-venue-card');
  await show(a, 'revealed-venue-card'); await show(b, 'revealed-venue-card'); await wait(3500); await shot('4-reveal');
  await caption('Venue, map pin, QR pass, ₹0 at the table, and a Swiggy Scenes event for afterwards.');
  for (let i = 0; i < 4; i++) { await a.mouse.wheel(0, 320); await b.mouse.wheel(0, 320); await wait(1600); }
  await shot('5-pass');
  await a.getByTestId('toggle-trace-drawer-btn').scrollIntoViewIfNeeded(); await id(a, 'toggle-trace-drawer-btn').click(); await wait(2500);
  await caption('Every Swiggy MCP call is logged and labelled live or replayed.'); await wait(4000); await shot('6-trace');
  const end = Date.now();
  const va = a.video(), vb = b.video();
  await h.ctx.close(); await f.ctx.close();
  fs.writeFileSync(out + '/meta.json', JSON.stringify({ a: await va.path(), b: await vb.path(), sa: (start - h.t) / 1000, sb: (start - f.t) / 1000, dur: (end - start) / 1000 }));
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
