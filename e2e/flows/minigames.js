// Every minigame once from Main menu → Minigames: its frame shows behind, it starts, and its own gesture
// registers. How games end (clocks, strikes, beatability) is tested in jest; here we only check input
// in a real browser, then reload out of the game instead of waiting for its clock.
const { phone, cleanEnd, sel } = require('../lib');

/** a finger drag (touch events, paced like a finger) */
async function touchDrag(p, x0, y0, x1, y1, steps = 10) {
  const cdp = p.cdp ?? (p.cdp = await p.ctx.newCDPSession(p.page));
  const at = (k) => [{ x: x0 + ((x1 - x0) * k) / steps, y: y0 + ((y1 - y0) * k) / steps }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
  for (let k = 1; k <= steps; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(k) }); await p.page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
async function until(fn, ms = 6000) { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; } return false; }

const board = (p) => p.page.evaluate(() => { const [W, H] = [innerWidth, innerHeight]; const u = Math.min(W / 360, H / 700); return { u, ox: (W - 360 * u) / 2, oy: (H - 700 * u) / 2 }; });
const at = async (p, x, y) => { const { u, ox, oy } = await board(p); return [ox + x * u, oy + y * u]; };

/** game id → its root testID and a gesture that must register */
const GAMES = {
  // (a tap in the count-in does nothing you can see: it runs, and takes taps)
  skipBeat: ['skip-beat', async (p) => { await p.page.touchscreen.tap(...(await at(p, 180, 400))); return p.has('skip-beat'); }],
  // scrubbing the dog keeps the game going
  bath: ['bath-time', async (p) => {
    for (let i = 0; i < 3; i++) await touchDrag(p, ...(await at(p, 160, 420)), ...(await at(p, 260, 420)));
    return p.has('bath-time');
  }],
  // a dish you take has to be made again: its number shows
  orderUp: ['order-up', async (p) => {
    await p.page.touchscreen.tap(...(await at(p, 137, 650)));
    return until(() => p.page.evaluate(() => [...document.querySelectorAll('[data-testid="order-up"] div')].some((e) => !e.children.length && /^[1-3]$/.test(e.textContent))), 2500);
  }],
  boarding: ['final-boarding', async (p) => {
    const was = await p.text('boarding-count');
    await touchDrag(p, ...(await at(p, 180, 620)), ...(await at(p, 100, 620)));
    return until(async () => (await p.text('boarding-count')) !== was, 9000);
  }],
};

module.exports = {
  skip: 'no button opens the minigames since 2026-12-30',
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
      await p.tap('game-ad-skip');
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
