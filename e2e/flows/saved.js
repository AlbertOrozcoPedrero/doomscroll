// Your saved posts: the save button held opens them in a drawer, three to a row with two rows in sight; one tapped is back in
// the feed once the drawer is gone. SHOTS=dir saves a screenshot of it.
const { phone, cleanEnd, finger, sel } = require('../lib');

module.exports = {
  name: 'saved posts: in a drawer, three to a row, and back into the feed',
  async run({ browser, url, saves, check }) {
    const p = await phone(browser, url, { save: saves.hands });
    const { page, tap, has } = p;
    const { width: W, height: H } = page.viewportSize();
    const f = finger(p);
    await p.waitFor('menu-continue');
    await tap('menu-continue');
    await p.skipTo('to-shop', 20000);
    await tap('to-shop');
    await p.gone('friend-shop', 20000);
    await tap('play-night');
    await p.gone('round-screen', 20000);
    await page.waitForTimeout(900);
    const box = (id) => page.locator(sel(id)).first().boundingBox();
    const n = await page.locator(sel('save-button')).last().evaluate((e) => Number(e.textContent.match(/\d+/)?.[0]));
    for (let i = 0; i < n; i++) { await page.locator(sel('save-button')).last().click(); await page.waitForTimeout(900); }
    const hold = async () => { const b = await page.locator(sel('save-button')).last().boundingBox(); await f.down(b.x + b.width / 2, b.y + 15); await page.waitForTimeout(500); await f.up(); await page.waitForTimeout(900); };
    await hold();
    check(`held: all ${n} saved posts are in the drawer`, n === 5 && (await has('saved-sheet')) && (await has(`saved-${n - 1}`)));
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/saved.png` });
    const at = await Promise.all(Array.from({ length: n }, (_, i) => box(`saved-${i}`)));
    check('three to a row, two rows, all of them in sight', at.slice(0, 3).every((b) => b.y === at[0].y) && at[3].y > at[0].y + at[0].height && at[3].x === at[0].x && at.every((b) => b.x >= 0 && b.x + b.width <= W && b.y + b.height <= H));
    await page.touchscreen.tap(W / 2, H * 0.1);
    await p.gone('saved-sheet');
    check('closed with nothing picked: they are all still saved', !(await has('post-returning')));
    await hold();
    await page.locator(sel('saved-3')).first().tap();
    await p.gone('saved-sheet');
    await p.waitFor('post-returning');
    await p.gone('post-returning');
    await hold();
    check('the one picked is out of the drawer, back in the feed', (await has('saved-3')) && !(await has('saved-4')));
    await cleanEnd(p, check);
  },
};
