// Seen hands: a feed of only pets and food (the "hands" save) so hands come often. The chain's photo strip on
// the post (a Double waiting, a Full scoring on its 5th post, empty after a hand), and a Poker scoring stage by stage: a paused
// clock steps through its moment. SHOTS=dir saves a 2× screenshot of each.
const path = require('path');
const { phone, sel, cleanEnd } = require('../lib');

const shot = async (p, name) => { if (process.env.SHOTS) await p.page.screenshot({ path: path.join(process.env.SHOTS, `hands-${name}.png`) }); };

module.exports = {
  name: 'Seen hands: the chain tracker and a Poker scoring',
  async run({ browser, url, saves, check }) {
    const p = await phone(browser, url, { save: saves.hands });
    const { page } = p;
    // a controllable clock (installed, then the page reloads: the save stays)
    await page.clock.install();
    await page.reload();
    await page.waitForTimeout(1500);
    if (await p.has('menu-continue')) await p.tap('menu-continue');
    // the shop's only way on: her message, a reply, the free gift, then Night
    await p.skipTo('to-shop', 20000);
    await p.tap('to-shop');
    await p.tap('gift-answer-0');
    await p.waitFor('gift-boxes');
    await p.tap(await page.evaluate(() => document.querySelector('[data-testid^="gift-gift"]')?.getAttribute('data-testid')));
    await p.tap('gift-night');
    await p.tap('play-night');
    await p.skipTo('like-button', 20000);
    await page.waitForTimeout(600);
    check('the strip shows the first post as a card, no hand yet', (await p.has('hand-tracker')) && !(await p.has('hand-now')));
    const now = async () => ((await p.has('hand-now')) ? p.text('hand-now') : '');
    const waiting = { DOUBLE: false, FULL: false };
    let poker = false;
    let liked = false;
    let multShot = false;
    for (let i = 0; i < 80 && !poker; i++) {
      // pause the clock right before each swipe: if it makes a Poker, step through the moment
      // (a little ahead: the page's clock keeps running while we ask it the time)
      await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 120).catch(() => page.clock.pauseAt(Date.now() + 2000));
      await page.keyboard.press('ArrowDown');
      for (let t = 0; t < 30 && !poker; t++) {
        await page.clock.runFor(20);
        poker = await p.has('hand-score-name-poker');
      }
      if (poker) break;
      await page.clock.resume();
      await page.waitForTimeout(450);
      // like the first post of a chain (the earliest like counts most)
      if (!(await p.has('hand-now')) && (await p.has('hand-chip-^'))) await page.locator(sel('like-button')).last().click({ timeout: 500 }).catch(() => {});
      await page.waitForTimeout(150);
      if (!liked && (await p.has('hand-like-badge'))) { liked = true; await shot(p, 'tracker-liked'); }
      if (!multShot && (await p.has('hand-preview-mult'))) { multShot = true; await shot(p, 'tracker-multiplied'); }
      const n = await now();
      if ((n === 'DOUBLE' || n === 'FULL') && !waiting[n] && !(await p.has('hand-score'))) {
        waiting[n] = true;
        if (n === 'DOUBLE') check('a Double waits in the strip, with the score it would pay above it', (await p.has('hand-preview-total')) && (await p.text('hand-preview-total')).length > 0);
        else check('a Full waits', true);
        await shot(p, `waiting-${n.toLowerCase()}`);
      }
      if (await p.has('hand-score')) await page.waitForSelector(sel('hand-score-layer'), { state: 'detached', timeout: 12000 }).catch(() => {});
    }
    check('a liked post shows a small heart on its card', liked);
    check('a Poker scored', poker);
    // while it scores, the feed holds still: a swipe (key or wheel) doesn't move on
    const postNow = () => page.evaluate(() => [...document.querySelectorAll('[data-testid^="post-"]')].map((e) => e.getAttribute('data-testid')).filter((id) => /^post-\d+$/.test(id)).join(','));
    const before = await postNow();
    await page.keyboard.press('ArrowDown');
    await page.mouse.wheel(0, 200);
    await page.clock.runFor(400);
    check('the feed does not scroll while a hand scores', (await postNow()) === before && before !== '');
    const earnedBefore = await p.text('hud-earned');
    // step through the moment; a screenshot at each stage (the frame before the total flies = the total)
    const save = async (name, buf) => { if (process.env.SHOTS) require('fs').writeFileSync(path.join(process.env.SHOTS, `hands-poker-${name}.png`), buf); };
    const frame = () => (process.env.SHOTS ? page.screenshot() : Promise.resolve(Buffer.alloc(0)));
    const got = new Set();
    let last = null;
    let sawTotal = false;
    for (let t = 0; t < 14000 && (await page.locator(sel('hand-score-layer')).count()) > 0; t += 60) {
      await page.clock.runFor(60);
      const buf = await frame();
      const at = async (name, cond) => { if (!got.has(name) && cond) { got.add(name); await save(name, buf); } };
      await at('1-lift', t >= 120);
      await at('2-name', t >= 420);
      await at('3-points', t >= 720);
      await at('4-like-pop', await p.has('hand-score-pop'));
      await at('5-mult', (await p.has('hand-score-mult')) && !(await p.has('hand-score-pop')));
      if (!got.has('7-fly') && (await p.has('hand-score-flyer'))) {
        sawTotal = true;
        if (last) await save('6-total', last);
        got.add('7-fly');
        await page.clock.runFor(140);
        await save('7-fly', await frame());
      }
      last = buf;
    }
    await page.clock.runFor(200);
    await save('8-landed', await frame());
    check('the Poker counts its 🧠 up, shows its total, then flies in', sawTotal && (await page.locator(sel('hand-score-layer')).count()) === 0);
    check('its total landed in the 🧠 counter', (await p.text('hud-earned')) !== earnedBefore);
    check('the tracker is empty after the Poker (no cards, no hand, no score)', !(await p.has('hand-now')) && !(await p.has('hand-preview')));
    await shot(p, 'tracker-empty');
    await page.clock.resume();
    // keep scrolling: a Double waits in the strip; a Full scores on its 5th post (it never waits for a 6th)
    let fullScored = false;
    for (let i = 0; i < 80 && !(waiting.DOUBLE && fullScored) && !(await p.has('wake-button')); i++) {
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(450);
      const n = await now();
      if (n === 'DOUBLE' && !waiting[n] && !(await p.has('hand-score'))) {
        waiting[n] = true;
        await shot(p, 'waiting-double');
      }
      if (n === 'FULL' && !(await p.has('hand-score'))) waiting.FULL = true;
      if (await p.has('hand-score-name-full')) {
        fullScored = true;
        await shot(p, 'full-scores');
      }
      if (await p.has('hand-score')) await page.waitForSelector(sel('hand-score-layer'), { state: 'detached', timeout: 12000 }).catch(() => {});
    }
    check('a Double waited in the strip', waiting.DOUBLE);
    if (fullScored) check('a Full scored on its 5th post, without waiting in the strip', !waiting.FULL);
    cleanEnd(p, check);
    await p.ctx.close();
  },
};
