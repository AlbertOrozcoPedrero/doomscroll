// The core loop, once, on a fresh install: menu → settings (Test mode: free shop) → new run → the feed (like, swipe,
// look around, options) → like and scroll until the target is beaten → what it paid is the next post, then the shop, and
// can't be scrolled past → Continue → the round's three targets → the next posts.
const { phone, cleanEnd, sel, finger } = require('../lib');

module.exports = {
  name: 'core loop: new run → posts → payout → shop → targets → posts, one feed',
  async run({ browser, url, check }) {
    const p = await phone(browser, url, { easy: true }); // (it likes without choosing: the real goal is sometimes missed)
    const { page } = p;
    // Test mode (free shop) and both in the feed, in Settings
    await p.tap('menu-settings');
    await p.tap('test-mode-on');
    await p.tap('feed-both');
    await p.tap('settings-close');
    await p.tap('menu-new-run');
    // (a new player: how to play comes first)
    await p.tap('how-to-skip');
    await p.waitFor('start-run');
    await p.tap('new-run-who-boy');
    await p.tap('character-ming');
    check('new run: pick who you play as', (await p.text('new-run-name')).includes('Ming'));
    // a swipe, anywhere on the screen: one character over, however long it is; from a button too, which isn't pressed
    const { width: SW, height: SH } = page.viewportSize();
    const who = () => p.text('new-run-name');
    const swipe = async (x, y, dx, dy) => {
      const f = await finger(p);
      await f.down(x, y);
      await f.move(x + dx, y + dy);
      await f.up();
      await page.waitForTimeout(250);
    };
    const start = await page.locator(sel('start-run')).boundingBox();
    const ming = await who();
    // (Ming is the first of the second row: nobody to the left)
    const seen = [ming];
    for (const [x, y, dx] of [[SW * 0.8, SH * 0.3, -SW * 0.6], [SW * 0.2, SH * 0.3, SW * 0.6], [SW * 0.2, SH * 0.3, 60], [SW * 0.2, SH * 0.3, 60], [SW * 0.8, SH * 0.3, -60], [SW * 0.8, SH * 0.3, -60]]) {
      await swipe(x, y, dx, 0);
      seen.push(await who());
    }
    const [, edge, a, b, c, d, e] = seen;
    check('new run: a swipe goes one character over, long or short, one after another, and stops at the edge', edge === ming && new Set([ming, a, b, c]).size === 4 && d === b && e === a);
    await swipe(start.x + start.width * 0.7, start.y + start.height / 2, -80, 0);
    check('new run: a swipe over Start does it too, without starting', (await p.has('new-run-screen')) && (await who()) === ming);
    await p.tap('character-ming');
    await p.tap('start-run');
    await p.skipTo('like-button');
    check('the feed shows', await p.has('feed'));

    // swipe sideways: look around the bedroom; the same way again stays; the other way goes back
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
    check('swipe left → look around the bedroom', await p.has('look-menu'));
    await drag(0.5, 0.15);
    await page.waitForTimeout(300);
    check('swiping the same way keeps you looking around', await p.has('look-around'));
    await drag(0.35, 0.8);
    await p.gone('look-around');
    check('swiping back → back to the feed', true);

    // like: the post goes into the hand and uses up one of tonight's likes; nothing is earned until 5 fill the hand
    const likesLeft = async () => parseInt((await p.text('like-button')).replace(/\D/g, ''), 10);
    const likes0 = await likesLeft();
    const earned0 = await p.text('hud-earned');
    const inHand = () => page.locator(sel('hand-card-^')).count();
    const cards0 = await inHand();
    await page.locator(sel('like-button')).last().click();
    await p.waitFor('hand-card-^', 3000).catch(() => {});
    check('a like puts the post in the hand and takes one like (its 🧠 waits until the hand is full)', cards0 === 0 && (await inHand()) === 1 && (await likesLeft()) === likes0 - 1 && (await p.text('hud-earned')) === earned0);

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

    // the hand's strip is always there under the bar
    check('the hand\'s strip shows on the post', await p.has('hand-tracker'));
    // scroll (liking on the way) until the night ends by itself; a hand scores on the way
    let handSeen = false;
    for (let i = 0; i < 300 && !(await p.has('payout')) && !(await p.has('game-over')); i++) {
      if (i % 2 === 0) await page.locator(sel('like-button')).last().click({ timeout: 500 }).catch(() => {});
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(100);
      if (!handSeen && (await p.has('hand-score'))) handSeen = true;
    }
    check('the target is beaten: no falling asleep, a scroll goes on to what it paid', (await p.has('payout')) && !(await p.has('wake-button')));
    check('hands scored tonight (seen on screen, counted in the run)', handSeen || (JSON.parse((await p.stored()) ?? '{}').stats?.hands ?? 0) > 0);
    // your clout is in the same place on every screen of the run
    const spot = async (id) => { const b = await page.locator(sel(id)).last().boundingBox(); return b && `${Math.round(b.x + b.width)},${Math.round(b.y + b.height / 2)}`; };
    const spots = [];
    const f = finger(p);
    // (it's there under the posts as soon as the target is beaten: the last scroll above may have come before it)
    if (await p.has('page-leaving')) await page.keyboard.press('ArrowDown');
    await p.gone('page-leaving');
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/payout.png` });
    check('what the posts paid is the next post', (await p.has('payout-total')) && !(await p.has('friend-shop')));
    spots.push(await spot('balance'));
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(400);
    check('only Collect goes on', await p.has('payout'));
    const held = Number((await p.text('balance')).trim());
    await p.tap('collect');
    await p.gone('payout');
    await p.gone('page-leaving');
    check('Collect: it is yours, and the shop comes', (await p.has('friend-shop')) && Number((await p.text('balance')).trim()) > held);
    spots.push(await spot('balance'));
    const top = async () => (await page.locator(sel('friend-shop')).boundingBox())?.y;
    const y0 = await top();
    await page.keyboard.press('ArrowDown');
    await page.mouse.wheel(0, 600);
    await f.down(200, 640);
    await f.move(200, 200);
    await f.up();
    await page.waitForTimeout(500);
    check('the shop can\'t be scrolled past', (await p.has('friend-shop')) && (await top()) === y0 && !(await p.has('feed')));
    await p.tap('to-shop');
    await p.gone('friend-shop');
    await p.gone('page-leaving');
    check('Continue: the round\'s three targets, the first one done', (await page.locator(sel('round-target-^')).count()) === 3 && (await p.text('round-stamp-1')) === 'DONE');
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(400);
    check('only its button goes on', await p.has('round-screen'));
    spots.push(await spot('balance'));
    await p.tap('play-night');
    await p.gone('round-screen');
    await p.gone('page-leaving');
    spots.push(await spot('hud-clout'));
    check('your clout never moves', new Set(spots).size === 1 && !!spots[0]);
    check('Start scrolling: straight into the next posts, no phone to pick up', (await p.has('feed')) && !(await p.has('stage-skip')));
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(400);
    check('and they scroll', (await onScreen()) === 1);
    cleanEnd(p, check);
    await p.ctx.close();
  },
};
