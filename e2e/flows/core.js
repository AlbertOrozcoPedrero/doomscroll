// The core loop, once, on a fresh install: menu → new run (Test difficulty: free shop) → the feed (like, swipe,
// look around, options) → scroll until the night ends → wake up → morning → shop: drag a pack onto your bar,
// reload (it's still open), drag its cards where they go until it closes → next night.
const { phone, cleanEnd, sel, finger, centreOf, dragTo } = require('../lib');

module.exports = {
  name: 'core loop: new run → night → morning → shop → next night',
  async run({ browser, url, check }) {
    const p = await phone(browser, url);
    const { page } = p;
    await p.tap('menu-new-run');
    await p.waitFor('start-run');
    check('new run: difficulties (Test included) and locations', (await p.has('new-run-test')) && (await p.has('location-bus')));
    await p.tap('new-run-test');
    await p.tap('location-bus');
    check('the start button shows the picks', (await p.text('start-run')).includes('Bus'));
    await p.tap('start-run');
    await p.skipTo('like-button');
    check('the feed shows', await p.has('feed'));

    // swipe sideways: look around the bus; the same way again stays; the other way goes back
    const fb = await page.locator(sel('feed')).boundingBox();
    const y = fb.y + fb.height * 0.55;
    const drag = async (from, to) => {
      await page.mouse.move(fb.x + fb.width * from, y);
      await page.mouse.down();
      for (let k = 1; k <= 8; k++) { await page.mouse.move(fb.x + fb.width * (from + ((to - from) * k) / 8), y + k); await page.waitForTimeout(16); }
      await page.mouse.up();
    };
    await drag(0.8, 0.24);
    await p.waitFor('look-around');
    check('swipe left → look around the bus', (await p.text('look-around')).includes('Bus') && (await p.has('look-menu')));
    await drag(0.5, 0.15);
    await page.waitForTimeout(300);
    check('swiping the same way keeps you looking around', await p.has('look-around'));
    await drag(0.35, 0.8);
    await p.gone('look-around');
    check('swiping back → back to the feed', true);

    // like: likes left and 🧠 both move
    const likes0 = await p.text('like-button');
    const earned0 = await p.text('hud-earned');
    await page.locator(sel('like-button')).last().click();
    await page.waitForFunction(([s, v]) => document.querySelectorAll(s)[document.querySelectorAll(s).length - 1]?.innerText.trim() !== v, [sel('like-button'), likes0], { timeout: 3000 }).catch(() => {});
    check('a like spends a like and earns', (await p.text('like-button')) !== likes0 && (await p.text('hud-earned')) !== earned0);

    // options → main menu → cancel, then swiping still works
    await p.tap('options-button');
    await p.tap('exit-run');
    await p.waitFor('confirm-modal');
    await p.tap('confirm-cancel');
    await p.gone('confirm-modal');
    // (by the post's index on screen: two posts in a row often share a category)
    const onScreen = () => page.evaluate(() => {
      const top = [...document.querySelectorAll('[data-testid^="post-"]')].filter((e) => /^post-\d+$/.test(e.getAttribute('data-testid'))).find((e) => Math.abs(e.getBoundingClientRect().top) < 120);
      return top ? Number(top.getAttribute('data-testid').slice(5)) : -1;
    });
    const before = await onScreen();
    for (let i = 0; i < 2; i++) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(200); }
    await page.waitForFunction((b) => {
      const top = [...document.querySelectorAll('[data-testid^="post-"]')].filter((e) => /^post-\d+$/.test(e.getAttribute('data-testid'))).find((e) => Math.abs(e.getBoundingClientRect().top) < 120);
      return top && Number(top.getAttribute('data-testid').slice(5)) > b;
    }, before, { timeout: 3000 }).catch(() => {});
    check('swiping still works after the modals', (await onScreen()) > before);

    // Seen hands: the chain tracker is always there under the bar
    check('the chain tracker shows beside the post icon', await p.has('hand-tracker'));
    // scroll (liking on the way) until the night ends by itself; a hand scores on the way
    let handSeen = false;
    for (let i = 0; i < 300 && !(await p.has('wake-button')) && !(await p.has('game-over')); i++) {
      if (i % 2 === 0) await page.locator(sel('like-button')).last().click({ timeout: 500 }).catch(() => {});
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(100);
      if (!handSeen && ((await p.has('hand-score')) || (await p.has('hand-now')))) handSeen = true;
    }
    // (the summary waits for the hands the night's end scored to play)
    if (!(await p.has('game-over'))) await p.waitFor('wake-button', 15000).catch(() => {});
    check('the night ends (end card with Wake up)', await p.has('wake-button'));
    await p.tap('wake-button');
    await p.waitFor('morning-intro');
    check('Seen hands scored tonight (seen on screen, counted in the run)', handSeen || (JSON.parse((await p.stored()) ?? '{}').stats?.hands ?? 0) > 0);
    await p.waitFor('morning-intro');
    check('morning wake-up plays', true);
    await p.skipTo('shop-grid');
    check('tap skips into the shop', await p.has('start-night'));

    // the shop: hold a pack and drag it onto your bar (OPEN; Test: free) → it opens in place of the grid
    const barAt = await centreOf(p, 'friends-items-bar');
    const tile = await page.evaluate(() => [...document.querySelectorAll('[data-testid^="pack-pack-"]')].map((e) => e.getAttribute('data-testid')).find((id) => !/-b\d+$/.test(id)));
    await dragTo(p, tile, barAt, { hold: 350 });
    await p.waitFor('pack-opening'); // the opening plays (tap skips it)
    await page.waitForTimeout(400);
    await p.tap('pack-reveal');
    await p.waitFor('shop-pack');
    check('a pack dragged onto the bar opens in place of the grid', !(await p.has('shop-grid')) && (await p.has('friends-items-bar')));
    await page.waitForTimeout(400); // let the save land
    await page.reload();
    await p.tap('menu-continue');
    await p.waitFor('shop-pack');
    check('an open pack survives a reload', true);
    // take cards: every card goes onto the bar (ADD FRIEND / TO YOUR BAG / USE; tarot cards: a post first)
    for (let round = 0; round < 6 && (await p.has('shop-pack')); round++) {
      await page.waitForTimeout(700); // dealt
      const card = await page.evaluate(() => document.querySelector('[data-testid^="shop-card-"]')?.getAttribute('data-testid'));
      if (!card) break;
      const post = await page.evaluate(() => [...document.querySelectorAll('[data-testid^="pack-post-"]')].map((e) => e.getAttribute('data-testid')).find((id) => !id.endsWith('-on')));
      if (post) await p.tap(post);
      const f = finger(p);
      const c = await centreOf(p, card);
      await f.down(c.x, c.y);
      await f.move(barAt.x, barAt.y, 12);
      await page.waitForTimeout(150);
      await f.up();
      await page.waitForTimeout(1300); // (a feed card: the posts shine first)
    }
    check('the pack closes after the last pick: the grid is back', !(await p.has('shop-pack')) && (await p.has('shop-grid')));
    await p.tap('start-night');
    await p.waitFor('play-night');
    await p.tap('play-night');
    await p.skipTo('like-button');
    check('night 2 starts', await p.has('feed'));
    cleanEnd(p, check);
    await p.ctx.close();
  },
};
