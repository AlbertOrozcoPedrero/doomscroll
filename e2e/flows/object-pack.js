// A post tapped, and an object dragged onto the posts of an open pack (not on that one): it flies to the middle first, and the post changes while it burns (or just after), its new picture there already.
const { phone, cleanEnd, sel } = require('../lib');
const SLOW_MS = 400;

module.exports = {
  name: 'object pack: the object flies in and burns, and the post changes, picture and all',
  async run({ browser, url, saves, check }) {
    const p = await phone(browser, url, { save: saves['object-pack'], slow: SLOW_MS });
    const { page } = p;
    await p.tap('menu-continue');
    await p.waitFor('object-pack');
    await page.waitForTimeout(2500);
    const post = await page.evaluate(() => [...document.querySelectorAll('[data-testid^="pack-post-"]')].map((e) => e.getAttribute('data-testid')).find((id) => /^pack-post-[a-z]+-\d+$/.test(id)));
    // every frame: has the post changed, how long had the object been on screen by then, is the new picture there
    await page.evaluate((id) => {
      const at = () => document.querySelector(`[data-testid="${id}"]`);
      const old = at().getAttribute('aria-label');
      window.__pack = { burnt: 0, first: 0, bare: 0, after: 0, old, now: old };
      const look = () => {
        const e = at();
        const label = e?.getAttribute('aria-label');
        const fx = !!document.querySelector('[data-testid="fx-use"]');
        if (fx) window.__pack.burnt++;
        if (label !== old) {
          if (!window.__pack.after) window.__pack.first = window.__pack.burnt;
          window.__pack.now = label;
          window.__pack.after++;
          const img = e.querySelector('img');
          if (!img || !img.complete || !img.naturalWidth) window.__pack.bare++;
        }
        requestAnimationFrame(look);
      };
      look();
    }, post);
    // the post tapped, then the object dragged from the fan onto the posts
    await page.locator(sel(post)).click();
    const mid = async (id) => { const r = await page.locator(sel(id)).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
    const box = await page.locator(sel('pack-area')).boundingBox();
    const to = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(...(await mid('pack-object-1')));
    await page.mouse.down();
    await page.mouse.move(to[0], to[1] + 60, { steps: 12 });
    await page.waitForTimeout(150);
    await page.mouse.move(...to, { steps: 4 });
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/pack-1-held.png` });
    await page.mouse.up();
    await page.waitForFunction(() => window.__pack.after > 30, null, { timeout: 10000 });
    const r = await page.evaluate(() => window.__pack);
    console.log('   ', JSON.stringify(r));
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/pack-2-changed.png` });
    check('the object flies and burns', r.burnt > 10);
    check('the post changes only once the object has flown in', r.first > 20); // (it flies for 340 ms)
    check('its new picture is there from the first frame', r.bare === 0);
    cleanEnd(p, check);
    await p.ctx.close();
  },
};
