// Your ex takes one of your liked posts out of the hand: it's marked and shakes before it goes, its place stays empty and the next like fills it;
// the like isn't given back. The last like scores the hand with the posts it has. SHOTS=dir saves a screenshot of each stage.
const path = require('path');
const { phone, sel, cleanEnd } = require('../lib');

module.exports = {
  name: 'the last like scores a short hand; your ex shows which post it takes',
  async run({ browser, url, saves, check }) {
    const p = await phone(browser, url, { save: saves['last-like'] });
    const { page } = p;
    const shot = async (name) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `last-${name}.png`) }); };
    await page.clock.install();
    await page.reload();
    await p.waitFor('menu-continue');
    await p.tap('menu-continue');
    await p.waitFor('like-button', 20000);
    await page.waitForTimeout(1200);
    const count = (id) => page.locator(sel(id)).count();
    const likes = async () => Number((await page.locator(sel('like-button')).last().evaluate((e) => e.textContent)).match(/\d+/)?.[0]);
    const like = async () => { await page.locator(sel('like-button')).last().click(); };
    const next = async () => { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(700); };
    const xs = () => page.locator(sel('hand-card-n^')).evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().x)).sort((a, b) => a - b));

    check('5 likes left', (await likes()) === 5);
    // (the feed moves on by itself after a like)
    for (let i = 0; i < 3; i++) { await like(); await page.waitForTimeout(1300); }
    check('3 likes, 3 posts in the hand', (await count('hand-card-n^')) === 3 && (await likes()) === 2);
    const places = await page.locator(sel('hand-place')).evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().x)));

    // one skipped, and your ex right after it, on a paused clock
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 200);
    await page.keyboard.press('ArrowDown');
    for (let t = 0; t < 150 && !(await p.has('hand-card-stolen')); t++) await page.clock.runFor(20);
    check('the post it takes is marked', (await p.has('hand-card-stolen')) && (await count('hand-card-n^')) === 2);
    await page.clock.runFor(700);
    await shot('ex-marked');
    const waiting = await xs();
    check('the others stay in their places', waiting.length === 2 && waiting.every((x) => places.some((q) => Math.abs(q - x) <= 1)) && waiting.join() !== places.slice(0, 2).join());
    await page.clock.runFor(650);
    await shot('ex-goes');
    await page.clock.runFor(900);
    await shot('ex-gone');
    const after = await xs();
    check('then it is gone, and its place stays empty', !(await p.has('hand-card-stolen')) && after.join() === waiting.join());
    await page.clock.resume();

    await next();
    check('the like is not given back', (await likes()) === 2);
    await like();
    await page.waitForTimeout(250);
    check('the next like fills the empty place', (await xs()).every((x, i) => Math.abs(x - places[i]) <= 4) && (await count('hand-card-n^')) === 3);
    await shot('ex-filled');
    await page.waitForTimeout(1100);
    await like();
    await p.waitFor('hand-score', 5000);
    check('the last like scores a hand of 4', (await count('hand-score-card-^')) === 4);
    await page.waitForTimeout(1200);
    await shot('short-hit');
    await p.gone('hand-score-layer', 30000);
    await cleanEnd(p, check);
  },
};
