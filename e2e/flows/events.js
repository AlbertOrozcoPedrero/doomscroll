// Practice every location event once from Main menu → Events: the cue shows on the feed, looking up (← / →)
// shows the spot, the gesture it asks for (tap / swipe / scratch) handles it. Event rules (timers, odds,
// rewards) live in jest; this checks the gestures and wiring in a real browser.
const { phone, cleanEnd, sel } = require('../lib');

const EVENTS = [
  ['bathroom.knock', 'ArrowRight'],
  ['bathroom.legs', 'ArrowRight'],
  ['bus.stop', 'ArrowRight'],
  ['bus.ticket', 'ArrowLeft'],
  ['couch.pet', 'ArrowRight'],
  ['couch.fight', 'ArrowLeft'],
  ['couch.still', 'ArrowLeft'],
  ['office.boss', 'ArrowRight'],
];

// KNOWN BUG (Nov 2026): while looking around, the Main menu button covers these events' spot (bottom of the room)
const COVERED = new Set(['bathroom.legs', 'bus.ticket', 'couch.pet', 'office.boss']);

module.exports = {
  skip: 'the Events button is hidden from the main menu for now',
  name: 'events: each one handled once (tap / swipe / scratch)',
  async run({ browser, url, save, check }) {
    const p = await phone(browser, url, { save });
    const { page } = p;
    await p.waitFor('menu-events');
    const before = await p.stored();
    const play = async (id) => {
      await p.tap(`event-${id}`);
      await p.tap('play-event');
      // skip the intro until the cue shows
      for (let i = 0; i < 30 && !(await page.locator('[data-testid^="event-cue-"]').count()); i++) { await page.mouse.click(195, 400); await page.waitForTimeout(150); }
    };
    for (const [id, key] of EVENTS) {
      if (!(await p.has('events-screen'))) await p.tap('menu-events');
      await play(id);
      check(`${id}: the cue shows on the feed`, (await page.locator('[data-testid^="event-cue-"]').count()) > 0);
      await page.keyboard.press(key);
      await page.waitForTimeout(900); // the room pans to the spot
      // the Main menu button (look-around) must not sit on the spot
      const box = async (q) => page.locator(q).first().boundingBox().catch(() => null);
      const m = await box(sel('look-menu'));
      const sp = await box('[data-testid="event-spot-button"], [data-testid="event-swipe"], [data-testid="event-rub"]');
      const covered = !!(m && sp && !(m.x + m.width <= sp.x || sp.x + sp.width <= m.x || m.y + m.height <= sp.y || sp.y + sp.height <= m.y));
      const name = `${id}: the Main menu button leaves the spot free`;
      if (COVERED.has(id)) check.known(name, !covered);
      else check(name, !covered);
      // (out of the way for the gesture, so a covered spot still gets its mechanics tested)
      if (covered) await page.locator(sel('look-menu')).evaluate((el) => { el.style.display = 'none'; });
      await page.locator('[data-testid="event-spot-button"], [data-testid="event-swipe"], [data-testid="event-rub"]').first().waitFor({ state: 'attached', timeout: 4000 }).catch(() => {});
      if (await p.has('event-rub')) {
        // scratch: finger down, back and forth (lifting in the middle starts the count again)
        const a = await page.locator(sel('event-rub')).boundingBox();
        const cx = a.x + a.width / 2, cy = a.y + a.height / 2;
        const scratch = async (n) => { await page.mouse.move(cx, cy); await page.mouse.down(); for (let i = 0; i < n; i++) await page.mouse.move(cx + (i % 2 ? -30 : 30), cy, { steps: 3 }); };
        await scratch(4); await page.mouse.up();
        check(`${id}: lifting the finger resets the scratches`, (await page.getByText('Don’t lift! Start again').count()) > 0);
        await scratch(22); await page.mouse.up();
      } else if (await p.has('event-swipe')) {
        const a = await page.locator(sel('event-swipe')).boundingBox();
        const t = page.locator(sel('event-swipe-target'));
        const sx = a.x + a.width / 2, sy = a.y + a.height / 2;
        const to = (await t.count()) ? await t.boundingBox() : { x: sx, y: sy - 120 };
        await page.mouse.move(sx, sy); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 8 }); await page.mouse.up();
      } else {
        const btn = page.locator(sel('event-spot-button'));
        for (let i = 0; i < 16 && (await btn.count()); i++) {
          const bb = await btn.boundingBox().catch(() => null);
          if (bb) await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
          await page.waitForTimeout(50);
        }
      }
      await page.getByText('Handled it!').first().waitFor({ timeout: 3000 }).catch(() => {});
      check(`${id}: handled`, (await page.getByText('Handled it!').count()) > 0);
      if (id === 'office.boss') check(`${id}: a spreadsheet goes up on the screen`, await p.has('office-spreadsheet'));
      if (id === 'bathroom.knock') {
        await p.tap('practice-again');
        for (let i = 0; i < 30 && !(await page.locator('[data-testid^="event-cue-"]').count()); i++) { await page.mouse.click(195, 400); await page.waitForTimeout(150); }
        check(`${id}: Play again replays it`, (await page.locator('[data-testid^="event-cue-"]').count()) > 0);
      }
      await p.tap('practice-events');
      await p.waitFor('events-screen');
    }
    await p.tap('events-back');
    check('practicing leaves your run untouched', (await p.stored()) === before);
    cleanEnd(p, check);
    await p.ctx.close();
  },
};
