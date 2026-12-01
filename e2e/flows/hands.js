// Seen hands: a feed of only pets and food (the "hands" save) so hands come often. The chain tracker beside
// the post's big icon (a Double waiting, a Full waiting, empty after a hand), and a Poker scoring stage by stage: a paused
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
    await p.skipTo('start-night', 20000);
    await p.tap('start-night');
    await p.tap('play-night');
    await p.skipTo('like-button', 20000);
    await page.waitForTimeout(600);
    check('the tracker shows the first post as a chip, no hand yet', (await p.has('hand-tracker')) && !(await p.has('hand-now')));
    const now = async () => ((await p.has('hand-now')) ? p.text('hand-now') : '');
    const waiting = { DOUBLE: false, FULL: false };
    let poker = false;
    for (let i = 0; i < 80 && !poker; i++) {
      // pause the clock right before each swipe: if it makes a Poker, step through the moment
      await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10);
      await page.keyboard.press('ArrowDown');
      for (let t = 0; t < 30 && !poker; t++) {
        await page.clock.runFor(20);
        poker = await p.has('hand-score-name-poker');
      }
      if (poker) break;
      await page.clock.resume();
      await page.waitForTimeout(450);
      const n = await now();
      if ((n === 'DOUBLE' || n === 'FULL') && !waiting[n] && !(await p.has('hand-score'))) {
        waiting[n] = true;
        if (n === 'DOUBLE') check('a Double waits beside the icon, with the score it would pay under it', (await p.has('hand-preview-total')) && (await p.text('hand-preview-total')).length > 0);
        else check('a Full waits', true);
        await shot(p, `waiting-${n.toLowerCase()}`);
      }
      if (await p.has('hand-score')) await page.waitForSelector(sel('hand-score-layer'), { state: 'detached', timeout: 6000 }).catch(() => {});
    }
    check('a Poker scored', poker);
    const earnedBefore = await p.text('hud-earned');
    const steps = [[170, '1-lift'], [260, '2-name'], [500, '3-points'], [380, '4-points-more'], [330, '5-mult'], [330, '6-total'], [480, '7-fly'], [400, '8-landed']];
    let sawTotal = false;
    for (const [ms, name] of steps) {
      await page.clock.runFor(ms);
      if (name === '6-total') sawTotal = (await p.text('hand-score-total')).length > 0;
      await shot(p, `poker-${name}`);
    }
    check('the Poker counts Points, slams its ×6 and shows its total', sawTotal && (await page.locator(sel('hand-score-layer')).count()) === 0);
    check('its total landed in the 🧠 counter', (await p.text('hud-earned')) !== earnedBefore);
    check('the tracker is empty after the Poker (dashed slots, no hand, no score)', !(await p.has('hand-now')) && !(await p.has('hand-preview')));
    await shot(p, 'tracker-empty');
    await page.clock.resume();
    // keep scrolling for whatever hasn't waited yet (a Full)
    for (let i = 0; i < 60 && !(waiting.DOUBLE && waiting.FULL) && !(await p.has('wake-button')); i++) {
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(450);
      const n = await now();
      if ((n === 'DOUBLE' || n === 'FULL') && !waiting[n] && !(await p.has('hand-score'))) {
        waiting[n] = true;
        await shot(p, `waiting-${n.toLowerCase()}`);
      }
      if (await p.has('hand-score')) await page.waitForSelector(sel('hand-score-layer'), { state: 'detached', timeout: 6000 }).catch(() => {});
    }
    check('a Double and a Full waited in the tracker', waiting.DOUBLE && waiting.FULL);
    cleanEnd(p, check);
    await p.ctx.close();
  },
};
