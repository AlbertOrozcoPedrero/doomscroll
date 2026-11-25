// The core loop, once, on a fresh install: menu → new run (Test difficulty: free shop) → the feed (like, swipe,
// look around, options) → scroll until the night ends → wake up → morning → shop: buy a pack, reload (it's still
// open), pick until it closes → next night.
const { phone, cleanEnd, sel } = require('../lib');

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

    // scroll (liking on the way) until the night ends by itself
    for (let i = 0; i < 200 && !(await p.has('wake-button')) && !(await p.has('game-over')); i++) {
      if (i % 2 === 0) await page.locator(sel('like-button')).last().click({ timeout: 500 }).catch(() => {});
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(100);
    }
    check('the night ends (end card with Wake up)', await p.has('wake-button'));
    await p.tap('wake-button');
    await p.waitFor('morning-intro');
    check('morning wake-up plays', true);
    await p.skipTo('shop-grid');
    check('tap skips into the shop', await p.has('start-night'));

    // the shop: buy a pack (Test: free), reload → it's still open, pick until it closes
    await page.locator('[data-testid^="pack-pack-"]:not([data-testid$="-pick"])').first().click();
    await page.locator('[data-testid^="buy-pack-"]').first().click();
    await p.waitFor('pack-modal');
    await page.waitForTimeout(400); // let the save land
    await page.reload();
    await p.tap('menu-continue');
    await p.waitFor('pack-modal');
    check('an open pack survives a reload', true);
    for (let round = 0; round < 6 && (await p.has('pack-modal')); round++) {
      if (await p.has('pack-reveal')) await page.locator(sel('pack-reveal')).click({ timeout: 1000 }).catch(() => {});
      const picks = page.locator('[data-testid^="pick-"]');
      if (await page.locator('[data-testid^="replace-"]').count()) await page.locator('[data-testid^="replace-"]').first().click(); // slots full: replace one
      else if (await p.has('friend-suggestions')) await picks.first().click(); // friends: a list with + buttons
      else for (let i = 0; i < (await picks.count()); i++) {
        const bb = await picks.nth(i).boundingBox();
        if (bb && bb.x > 20 && bb.x < 300) { await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); break; }
      }
      await page.waitForTimeout(700);
    }
    check('the pack closes after the last pick', !(await p.has('pack-modal')));
    await p.tap('start-night');
    await p.waitFor('play-night');
    await p.tap('play-night');
    await p.skipTo('like-button');
    check('night 2 starts', await p.has('feed'));
    cleanEnd(p, check);
    await p.ctx.close();
  },
};
