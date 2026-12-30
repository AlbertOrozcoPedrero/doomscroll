// How to play and the guided run (docs/guided-run.md), played whole with a finger, over a run of your own in progress: what a
// step doesn't ask for does nothing, and your run is as it was at the end, and on Skip.
const { phone, cleanEnd, finger, sel } = require('../lib');

module.exports = {
  name: 'how to play and the guided run',
  async run({ browser, url, saves, check }) {
    const p = await phone(browser, url, { save: saves.shop });
    const { page, tap, waitFor, has } = p;
    const { width: W, height: H } = page.viewportSize();
    const f = finger(p);
    const shots = process.env.SHOTS;
    const shot = (n) => shots && page.screenshot({ path: `${shots}/guide-${n}.jpg`, type: 'jpeg', quality: 85 });
    const up = async () => { await f.down(W * 0.4, H * 0.75); await f.move(W * 0.4, H * 0.4); await f.up(); };
    const like = async () => { for (let i = 0; i < 2; i++) { await page.touchscreen.tap(W * 0.4, H * 0.6); await page.waitForTimeout(90); } };
    const press = async (id) => { await waitFor(id); await page.locator(sel(id)).last().tap(); };
    const step = async (n) => { await waitFor(`guide-step-${n}`, 15000); await page.waitForTimeout(250); await shot(n); };
    const likes = async (n) => { for (let i = 0; i < n; i++) { if (i) await page.waitForTimeout(1300); await like(); } };
    const mine = JSON.parse(saves.shop);
    const same = async () => { const s = JSON.parse(await p.stored()); return s.seed === mine.seed && s.day === mine.day && s.clout === mine.clout && !s.friends.length; };
    const open = async () => {
      await tap('menu-how-to');
      for (let i = 0; i < 7; i++) { await tap('how-to-next'); await page.waitForTimeout(350); }
      await tap('how-to-guided');
      await step(1);
    };

    await waitFor('menu-continue');
    await shot('menu');
    await open();
    await tap('guide-skip');
    await waitFor('menu-continue');
    check('Skip: your own run is back', (await same()) && (await page.locator(sel('menu-continue')).innerText()).includes('200'));

    await page.waitForTimeout(700);
    await open();
    await tap('guide-tap');
    await step(2); await up(); await page.waitForTimeout(400);
    check('a swipe does nothing while it asks for a like', await has('guide-step-2'));
    await like();
    await step(3); await like(); await page.waitForTimeout(400);
    check('a like does nothing while it asks for a swipe', await has('guide-step-3'));
    await up();
    await step(4); await like();
    await step(5); await press('save-button');
    await step(6); await up();
    await step(7); await press('feed-button');
    await step(8); await page.touchscreen.tap(W / 2, H * 0.05);
    await step(9); await likes(2);
    await step(10); await like();
    await step(11);
    const b = await page.locator(sel('save-button')).last().boundingBox();
    await f.down(b.x + b.width / 2, b.y + 15); await page.waitForTimeout(500); await f.up();
    await page.waitForTimeout(400); await press('saved-0');
    await step(12); await like();
    await step(13); await up();
    await step(14); await page.waitForTimeout(shots ? 2500 : 0); await shot('14-later'); await press('collect');
    await step(15); await tap('guide-tap');
    await step(16); await press('add-pets.seen.4');
    await step(17); await press('buy-make.pets');
    await step(18); await press('open-pack-op3-0-0');
    await step(19); await press('pack-object-0'); await press('pack-use'); await press('pack-done');
    await step(20); await press('to-shop');
    await step(21); await press('play-night');
    await step(22); await likes(2);
    await step(23); await press('object-0'); await press('use-object-0');
    await step(24); await likes(3);
    await step(25);
    check('the Penta scores 600', (await page.locator(sel('guide-text')).innerText()).includes('600'));
    await tap('guide-tap');
    await waitFor('guide-end');
    check('nothing of it was stored', await same());
    await tap('guide-menu');
    await waitFor('menu-continue');
    check('at the end your own run is back', (await same()) && !(await has('guide')));
    cleanEnd(p, check);
    await p.ctx.close();
  },
};
