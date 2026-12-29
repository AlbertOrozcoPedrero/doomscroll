// A Feed pack: its new posts one at a time, with all of them in the carousel; a tap, a swipe or the carousel moves; Add puts one in your feed; after the last one you can add (2 of 5) it closes by itself.
const { phone, cleanEnd } = require('../lib');
const shot = async (p, name) => { if (process.env.SHOTS) await p.page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };

module.exports = {
  name: 'feed pack: add 2 of 5 new posts to your feed',
  async run({ browser, url, saves, check }) {
    const p = await phone(browser, url, { save: saves['feed-pack'] });
    const { page } = p;
    await p.tap('menu-continue');
    await p.waitFor('feed-pack');
    await p.waitFor('story-take');
    await page.waitForTimeout(600);
    await shot(p, 'feed-pack-1-story');
    const deck = async () => { const s = JSON.parse(await p.stored()); return (s.save ?? s).deck; };
    const before = (await deck()).length;
    const ids = (await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('doomscroll/save/v3')); return (s.save ?? s).objectPack.objects; }));
    check('5 posts, the first one on screen', ids.length === 5 && (await p.has(`story-${ids[0]}`)));
    // (over the carousel: on a small phone it's in the middle of the screen)
    const side = (id) => page.locator(`[data-testid="${id}"]`).click({ position: { x: 40, y: 300 } });
    const at = (i) => p.waitFor(`story-${ids[i]}`);
    await side('story-next');
    await at(1);
    await side('story-back');
    await at(0);
    const swipe = async (from, to, y) => {
      const cdp = await p.ctx.newCDPSession(page);
      const t = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y }] });
      await t('touchStart', from);
      for (let k = 1; k <= 6; k++) { await t('touchMove', from + ((to - from) * k) / 6); await page.waitForTimeout(16); }
      await t('touchEnd');
    };
    await swipe(300, 120, 300);
    await at(1);
    const c = await page.locator('[data-testid="pack-carousel"]').boundingBox();
    await swipe(120, 300, c.y + c.height / 2);
    await at(0);
    check('a tap and a swipe go on and back', true);
    await page.waitForTimeout(300);
    await p.tap(`pack-card-${ids[1]}`);
    await at(1);
    await p.tap('story-take');
    await at(2);
    await page.waitForTimeout(400);
    await shot(p, 'feed-pack-2-next');
    await p.tap(`pack-card-${ids[4]}`);
    await at(4);
    await p.tap('story-take');
    await p.waitFor('friend-shop');
    const now = (await deck()).map((x) => x.id);
    check('both joined your feed', now.length === before + 2 && now.includes(ids[1]) && now.includes(ids[4]));
    await page.waitForTimeout(800);
    check('the last one added: back in the shop by itself', !(await p.has('feed-pack')));
    cleanEnd(p, check);
    await p.ctx.close();
  },
};
