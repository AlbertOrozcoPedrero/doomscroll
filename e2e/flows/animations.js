// The animation lab (main menu → Animations): opens, builds a hand on the strip and scores it into the lab's
// counter, then plays every hand's moment with "Score now". SHOTS=dir saves a 2× screenshot of each stage.
const path = require('path');
const { phone, sel } = require('../lib');

module.exports = {
  name: 'Animation lab: every hand scoring, replayable',
  async run({ browser, url, check }) {
    const p = await phone(browser, url);
    const { page } = p;
    const shot = async (name) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `lab-${name}.png`) }); };
    await p.tap('menu-animations', 20000);
    check('the lab opens from the main menu', await p.has('anim-lab'));
    await shot('0-open');
    // Build + score a Full with 2 likes: the strip fills, then the moment
    await p.tap('anim-lab-hand-full');
    await p.tap('anim-lab-likes-2');
    await p.tap('anim-lab-build');
    await page.waitForTimeout(2200);
    check('the posts joined the strip', (await page.locator(sel('hand-chip-lab-^')).count()) >= 4);
    await shot('1-strip');
    await page.locator(sel('hand-score-name-full')).waitFor({ state: 'attached', timeout: 6000 });
    await page.waitForTimeout(900);
    await shot('2-full-slide');
    await page.locator(sel('hand-score-mult')).waitFor({ state: 'attached', timeout: 8000 });
    await page.waitForTimeout(500);
    await shot('3-full-mult');
    await page.locator(sel('hand-score-total')).waitFor({ state: 'attached', timeout: 8000 });
    await page.waitForTimeout(400);
    await shot('4-full-total');
    await page.locator(sel('hand-score-layer')).waitFor({ state: 'detached', timeout: 8000 });
    check('the Full landed in the counter', (await p.text('anim-lab-earned')) !== '0');
    // every hand, Score now (pictures, all liked), at 2×
    await p.tap('anim-lab-likes-all');
    await p.tap('anim-lab-pace-2');
    for (const h of ['double', 'triple', 'twoDoubles', 'poker']) {
      await p.tap(`anim-lab-hand-${h}`);
      await p.tap('anim-lab-score');
      await page.locator(sel(`hand-score-name-${h}`)).waitFor({ state: 'attached', timeout: 4000 });
      await page.locator(sel('hand-score-total')).waitFor({ state: 'attached', timeout: 8000 });
      await page.waitForTimeout(200);
      await shot(`5-${h}`);
      await page.locator(sel('hand-score-layer')).waitFor({ state: 'detached', timeout: 8000 });
    }
    check('every hand played its moment', true);
    await p.tap('anim-lab-back');
    check('back to the main menu', !(await p.has('anim-lab')) && (await p.has('menu-animations')));
    await p.ctx.close();
  },
};
