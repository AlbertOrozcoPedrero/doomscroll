// Every minigame once from Main menu → Minigames: its frame shows behind, it starts, and its own gesture
// registers. How games end (clocks, strikes, beatability) is tested in jest; here we only check input
// in a real browser, then reload out of the game instead of waiting for its clock.
const { phone, cleanEnd, sel } = require('../lib');

const counter = (p, id) => p.text(id).then((t) => !/^0\b/.test(t)).catch(() => false);
const center = (bb) => [bb.x + bb.width / 2, bb.y + bb.height / 2];
/** a finger drag (touch events, paced like a finger) */
async function touchDrag(p, x0, y0, x1, y1, steps = 10) {
  const cdp = p.cdp ?? (p.cdp = await p.ctx.newCDPSession(p.page));
  const at = (k) => [{ x: x0 + ((x1 - x0) * k) / steps, y: y0 + ((y1 - y0) * k) / steps }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
  for (let k = 1; k <= steps; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(k) }); await p.page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
async function until(fn, ms = 6000) { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; } return false; }

/** game id → its root testID and a gesture that must register */
const GAMES = {
  likeRush: ['like-rush', async (p) => until(async () => {
    const bb = await p.page.locator('[data-testid^="rush-post-"]').last().boundingBox().catch(() => null);
    if (bb && bb.y > 120 && bb.y < 700) await p.page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height * 0.4);
    else await p.page.waitForTimeout(80);
    return counter(p, 'rush-likes');
  })],
  whackPost: ['whack-post', async (p) => until(async () => {
    const bb = await p.page.locator('[data-testid^="whack-post-"]').last().boundingBox().catch(() => null);
    if (bb) await p.page.touchscreen.tap(...center(bb)); else await p.page.waitForTimeout(80);
    return counter(p, 'whack-likes');
  })],
  swipeRight: ['swipe-right', async (p) => until(async () => {
    if (await p.page.locator('[data-testid="swipe-card-post"]').count()) await p.page.locator(sel('swipe-like')).click({ timeout: 500 }).catch(() => {});
    else await p.page.locator(sel('swipe-nope')).click({ timeout: 500 }).catch(() => {});
    await p.page.waitForTimeout(250);
    return counter(p, 'swipe-count');
  })],
  feedNinja: ['feed-ninja', async (p) => until(async () => {
    const bb = await p.page.locator('[data-testid^="ninja-ball-"]').first().boundingBox().catch(() => null);
    if (!bb || bb.y < 80 || bb.y > 700) { await p.page.waitForTimeout(60); return false; }
    const cy = bb.y + bb.height / 2;
    await p.page.mouse.move(bb.x - 40, cy); await p.page.mouse.down();
    await p.page.mouse.move(bb.x + bb.width + 40, cy, { steps: 4 }); await p.page.mouse.up();
    return counter(p, 'ninja-sliced');
  })],
  frogHop: ['frog-hop', async (p) => {
    const x0 = (await p.page.locator(sel('frog')).boundingBox()).x;
    await p.page.keyboard.press('ArrowRight');
    return until(async () => (await p.page.locator(sel('frog')).boundingBox()).x > x0, 1500);
  }],
  feedSort: ['feed-sort', async (p) => {
    // tap a feed, then an empty one: its top posts move there
    const feeds = p.page.locator('[data-testid^="sort-feed-"]');
    const n = await feeds.count();
    let empty = -1;
    for (let i = 0; i < n && empty < 0; i++) if (!(await feeds.nth(i).locator('[data-testid^="sort-post-"]').count())) empty = i;
    if (empty < 0) return false;
    await feeds.nth(0).click(); await feeds.nth(empty).click();
    return until(async () => (await feeds.nth(empty).locator('[data-testid^="sort-post-"]').count()) > 0, 1500);
  }],
  postCrush: ['post-crush', async (p) => {
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
      const bb = await p.page.locator(`[data-testid^="crush-${r}-${c}"]`).first().boundingBox().catch(() => null);
      if (!bb) continue;
      const [x, y] = center(bb);
      await p.page.mouse.move(x, y); await p.page.mouse.down(); await p.page.mouse.move(x + 40, y, { steps: 6 }); await p.page.mouse.up();
      await p.page.waitForTimeout(380);
      if (await counter(p, 'crush-liked')) return true;
    }
    return false;
  }],
  postJam: ['post-jam', async (p) => {
    // a real touch drag, one cell at a time, on each block (good or bad) until one slides
    await p.page.locator('[data-testid^="jam-bad-"]').first().waitFor({ state: 'attached', timeout: 4000 });
    await p.page.waitForTimeout(300); // the board settles
    for (const el of await p.page.locator('[data-testid^="jam-bad-"], [data-testid^="jam-good-"]').all()) {
      for (const sign of [1, -1]) {
        const bb = await el.boundingBox(); const v = bb.height > bb.width; const [x, y] = center(bb); const d = sign * Math.min(bb.width, bb.height);
        await touchDrag(p, x, y, x + (v ? 0 : d), y + (v ? d : 0));
        await p.page.waitForTimeout(200);
      }
      if (!(await p.text('jam-moves')).startsWith('0 ')) return true;
    }
    return false;
  }],
};

module.exports = {
  skip: 'the Minigames button is hidden from the main menu for now',
  name: 'minigames: each one starts and takes its gesture',
  async run({ browser, url, save, check }) {
    const p = await phone(browser, url, { save });
    const { page } = p;
    await p.waitFor('menu-minigames');
    const before = await p.stored();
    const listed = await (async () => { await p.tap('menu-minigames'); await p.waitFor('minigames-screen'); return page.evaluate(() => [...document.querySelectorAll('[data-testid^="minigame-"]')].map((e) => e.getAttribute('data-testid').slice(9)).filter((id) => id !== 'info')); })();
    check(`every minigame is listed and tested (${listed.length})`, listed.length === Object.keys(GAMES).length && listed.every((g) => GAMES[g]));
    for (const [id, [root, gesture]] of Object.entries(GAMES)) {
      if (!(await p.has('minigames-screen'))) { await page.reload(); await p.tap('menu-minigames'); }
      await p.tap(`minigame-${id}`);
      await p.waitFor(`preview-${id}`);
      await p.tap('play-minigame');
      await p.tap('game-start');
      await p.waitFor(root);
      check(`${id}: starts, and its gesture registers`, await gesture(p));
      await page.reload();
      await p.waitFor('menu-minigames');
    }
    check('playing leaves your run untouched', (await p.stored()) === before);
    cleanEnd(p, check);
    await p.ctx.close();
  },
};
