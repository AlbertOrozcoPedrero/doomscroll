// A Feed pack: its new posts with their dopamine; tap one for what it is; Add puts it in your feed (2 of 5), then Done.
const { phone, cleanEnd } = require('../lib');
const shot = async (p, name) => { if (process.env.SHOTS) await p.page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };

module.exports = {
  name: 'feed pack: add 2 of 5 new posts to your feed',
  async run({ browser, url, saves, check }) {
    const p = await phone(browser, url, { save: saves['feed-pack'] });
    const { page } = p;
    await p.tap('menu-continue');
    await p.waitFor('feed-pack');
    await page.waitForTimeout(1500);
    await shot(p, 'feed-pack-1');
    const ids = await page.evaluate(() => [...document.querySelectorAll('[data-testid^="feed-pack-add-"]')].map((e) => e.getAttribute('data-testid').replace('feed-pack-add-', '')));
    check('5 posts', ids.length === 5);
    const deck = async () => { const s = JSON.parse(await p.stored()); return (s.save ?? s).deck; };
    const before = (await deck()).length;
    await p.tap(`feed-pack-tap-${ids[1]}`);
    await p.waitFor('feed-pack-tip');
    await page.waitForTimeout(400);
    await shot(p, 'feed-pack-2-tip');
    await page.mouse.click(200, 150);
    await page.waitForTimeout(400);
    await p.tap(`feed-pack-add-${ids[1]}`);
    await page.waitForTimeout(700);
    await shot(p, 'feed-pack-3-added');
    await p.tap(`feed-pack-add-${ids[4]}`);
    await page.waitForTimeout(700);
    const now = (await deck()).map((c) => c.id);
    check('both joined your feed', now.length === before + 2 && now.includes(ids[1]) && now.includes(ids[4]));
    await p.tap('pack-done');
    await p.waitFor('friend-shop');
    await page.waitForTimeout(800);
    check('Done: back in the shop', !(await p.has('feed-pack')));
    cleanEnd(p, check);
    await p.ctx.close();
  },
};
