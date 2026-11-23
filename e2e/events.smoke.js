// Main menu → Events → practice each bathroom event: the cue shows on the feed, ← / → looks up,
// the spot shows in the room, tapping it (enough times) handles the event.
const { chromium } = require('playwright');
const { emojiGuard } = require('./emojiGuard');
const http = require('http'), fs = require('fs'), path = require('path');
const root = process.env.WEB_DIR || '/tmp/export-web';
const server = http.createServer((req, res) => { let p = path.join(root, req.url.split('?')[0]); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html'); res.writeHead(200, { 'Content-Type': p.endsWith('.js') ? 'application/javascript' : 'text/html' }); fs.createReadStream(p).pipe(res); }).listen(8800);
let failed = false; const check = (name, ok) => { console.log((ok ? '  ✔ ' : '  ✘ ') + name); if (!ok) failed = true; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }); const rawEmoji = await emojiGuard(ctx);
  const SAVE = fs.readFileSync(process.env.E2E_SAVE, 'utf8').trim(); await ctx.addInitScript((v) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('doomscroll/save/v3', v); sessionStorage.setItem('seeded', '1'); } }, SAVE);
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const before = await (async () => { await page.goto('http://localhost:8800/'); await page.waitForTimeout(1500); return page.evaluate(() => localStorage.getItem('doomscroll/save/v3')); })();
  // the new ones: look up to the left and to the right (office: keyboard on one side, mouse on the other)
  const extra = [['bus.stop', 'ArrowRight'], ['bus.stop', 'ArrowLeft'], ['bus.ticket', 'ArrowRight'], ['bus.ticket', 'ArrowLeft'], ['couch.pet', 'ArrowRight'], ['couch.pet', 'ArrowLeft'], ['couch.fight', 'ArrowRight'], ['couch.fight', 'ArrowLeft'], ['couch.still', 'ArrowLeft'], ['office.boss', 'ArrowRight'], ['office.boss', 'ArrowLeft']];
  for (const [id, key] of extra) {
    if (!(await page.locator('[data-testid="events-screen"]').count())) { await page.locator('[data-testid="menu-events"]').click(); await page.waitForTimeout(900); }
    await page.locator(`[data-testid="event-${id}"]`).click(); await page.waitForTimeout(300);
    await page.locator('[data-testid="play-event"]').click(); await page.waitForTimeout(500);
    await page.mouse.click(195, 400); await page.waitForTimeout(1500);
    check(`${id}: the cue shows on the feed`, (await page.locator('[data-testid^="event-cue-"]').count()) > 0);
    await page.keyboard.press(key); await page.waitForTimeout(900);
    const tag = `${id} (${key === 'ArrowLeft' ? 'phone left' : 'phone right'})`;
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${id}-${key}.png`) });
    const swipe = page.locator('[data-testid="event-swipe"]');
    const rub = page.locator('[data-testid="event-rub"]');
    if (await rub.count()) {
      // scratch: finger down, back and forth fast; lifting once in the middle starts the count again
      const a = await rub.boundingBox(); const cx = a.x + a.width / 2, cy = a.y + a.height / 2;
      const scratch = async (n) => { await page.mouse.move(cx, cy); await page.mouse.down(); for (let i = 0; i < n; i++) await page.mouse.move(cx + (i % 2 ? -30 : 30), cy, { steps: 3 }); };
      await scratch(4); await page.mouse.up(); await page.waitForTimeout(100);
      check(`${tag}: lifting the finger resets the scratches`, (await page.getByText('Don’t lift! Start again').count()) > 0);
      if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${id}-${key}-lift.png`) });
      await scratch(22); await page.mouse.up();
    } else if (await swipe.count()) {
      const a = await swipe.boundingBox();
      const t = page.locator('[data-testid="event-swipe-target"]');
      const sx = a.x + a.width / 2, sy = a.y + a.height / 2;
      const to = (await t.count()) ? await t.boundingBox() : { x: sx, y: sy - 120 };
      await page.mouse.move(sx, sy); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 8 }); await page.mouse.up();
    } else {
      // tap until it's handled (the pet fight needs a few)
      const btn = page.locator('[data-testid="event-spot-button"]');
      for (let i = 0; i < 16 && (await btn.count()); i++) { const bb = await btn.boundingBox(); await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.waitForTimeout(50); }
    }
    await page.waitForTimeout(400);
    check(`${tag}: handled`, (await page.getByText('Handled it!').count()) > 0);
    // the boss walks by: a spreadsheet on your screen for a few seconds, then the screensaver again
    if (id === 'office.boss') {
      check(`${tag}: a spreadsheet is up on the screen`, (await page.locator('[data-testid="office-spreadsheet"]').count()) > 0 && (await page.locator('[data-testid="office-screensaver"]').count()) === 0);
      if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${id}-${key}-after.png`) });
      await page.waitForTimeout(5200);
      check(`${tag}: then the screensaver comes back`, (await page.locator('[data-testid="office-spreadsheet"]').count()) === 0 && (await page.locator('[data-testid="office-screensaver"]').count()) > 0);
    }
    if (id !== 'office.boss' && process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${id}-${key}-after.png`) });
    await page.locator('[data-testid="practice-events"]').click(); await page.waitForTimeout(900);
  }
  if (await page.locator('[data-testid="events-screen"]').count()) { await page.locator('[data-testid="events-back"]').click(); await page.waitForTimeout(600); }
  for (const id of ['bathroom.knock', 'bathroom.legs']) {
    if (!(await page.locator('[data-testid="events-screen"]').count())) { await page.locator('[data-testid="menu-events"]').click(); await page.waitForTimeout(900); }
    await page.locator(`[data-testid="event-${id}"]`).click(); await page.waitForTimeout(300);
    await page.locator('[data-testid="play-event"]').click(); await page.waitForTimeout(500);
    await page.mouse.click(195, 400); await page.waitForTimeout(1500); // skip the intro
    check(`${id}: the cue shows on the feed`, (await page.locator('[data-testid="event-cue-world"]').count()) > 0);
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${id}-cue.png`) });
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(900);
    check(`${id}: looking up shows the spot`, (await page.locator('[data-testid="event-spot-button"]').count()) > 0);
    const btn = page.locator('[data-testid="event-spot-button"]');
    for (let i = 0; i < 16 && (await btn.count()); i++) { const bb = await btn.boundingBox(); await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.waitForTimeout(50); }
    await page.waitForTimeout(200);
    check(`${id}: tapping handles it, then the practice overlay shows`, (await page.locator('[data-testid="practice-done"]').count()) > 0 && (await page.getByText('Handled it!').count()) > 0);
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${id}-done.png`) });
    if (id === 'bathroom.knock') {
      await page.locator('[data-testid="practice-again"]').click(); await page.waitForTimeout(500);
      await page.mouse.click(195, 400); await page.waitForTimeout(1500);
      check(`${id}: Play again replays it`, (await page.locator('[data-testid="event-cue-world"]').count()) > 0);
      await page.keyboard.press('ArrowRight'); await page.waitForTimeout(900);
      for (let i = 0; i < 3 && (await btn.count()); i++) { const bb = await btn.boundingBox(); await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.waitForTimeout(50); }
      await page.waitForTimeout(300);
    }
    await page.locator('[data-testid="practice-events"]').click(); await page.waitForTimeout(900);
    check(`${id}: Back to events opens the Events screen`, (await page.locator('[data-testid="events-screen"]').count()) > 0);
    await page.locator('[data-testid="events-back"]').click(); await page.waitForTimeout(600);
  }
  check('your run is untouched', (await page.evaluate(() => localStorage.getItem('doomscroll/save/v3'))) === before);
  check('no page errors', errors.length === 0); if (errors.length) console.log(errors);
  check('no raw 🧠 emoji in the UI', rawEmoji.size === 0); if (rawEmoji.size) console.log([...rawEmoji]);
  await b.close(); server.close(); process.exit(failed ? 1 : 0);
})();
