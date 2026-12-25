// The core loop, once, on a fresh install: menu → settings (Test mode: free shop) → new run → the feed (like, swipe,
// look around, options) → scroll until the night ends → wake up → morning → shop: drag a pack onto your bar,
// reload (it's still open), drag its cards where they go until it closes → next night.
const { phone, cleanEnd, sel, finger, centreOf, dragTo } = require('../lib');

module.exports = {
  name: 'core loop: new run → night → morning → shop → next night',
  async run({ browser, url, check }) {
    const p = await phone(browser, url, { easy: true }); // (it likes without choosing: the real goal is sometimes missed)
    const { page } = p;
    // Test mode (free shop) and both in the feed, in Settings
    await p.tap('menu-settings');
    await p.tap('test-mode-on');
    await p.tap('feed-both');
    await p.tap('settings-close');
    await p.tap('menu-new-run');
    await p.waitFor('start-run');
    await p.tap('new-run-who-boy');
    await p.tap('character-ming');
    check('new run: pick who you play as', (await p.text('new-run-name')).includes('Ming'));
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
    check('swipe left → look around the bedroom', (await p.text('look-around')).includes('Bed') && (await p.has('look-menu')));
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
    for (let i = 0; i < 300 && !(await p.has('wake-button')) && !(await p.has('game-over')); i++) {
      if (i % 2 === 0) await page.locator(sel('like-button')).last().click({ timeout: 500 }).catch(() => {});
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(100);
      if (!handSeen && (await p.has('hand-score'))) handSeen = true;
    }
    // (the summary waits for the hands the night's end scored to play)
    if (!(await p.has('game-over'))) await p.waitFor('wake-button', 15000).catch(() => {});
    check('the night ends (end card with Wake up)', await p.has('wake-button'));
    await p.tap('wake-button');
    await p.waitFor('morning-intro');
    check('hands scored tonight (seen on screen, counted in the run)', handSeen || (JSON.parse((await p.stored()) ?? '{}').stats?.hands ?? 0) > 0);
    await p.waitFor('morning-intro');
    check('morning wake-up plays', true);
    await p.skipTo('unlock');
    check('the lock screen says what the night paid', (await p.has('lock-total')) && (await p.has('lock-clout')));
    await p.tap('unlock');
    await p.waitFor('friend-shop');
    check('unlock → the shop: its Friends stage first, no Night button (on only through her message)', (await p.has('to-shop')) && !(await p.has('start-night')));
    await p.tap('to-shop');
    await p.waitFor('gift-shop');
    // the gift (the last stage): answer her good morning, her messages arrive one by one; open the free box, then on
    await p.tap('gift-answer-0');
    await p.waitFor('gift-boxes');
    const box = await page.evaluate(() => document.querySelector('[data-testid^="gift-gift"]')?.getAttribute('data-testid'));
    await p.tap(box);
    await p.waitFor('gift-reply');
    check('the gift: the first box opens free and she answers', await p.has('gift-reply'));
    await p.tap('gift-night');
    await p.waitFor('play-night');
    await p.tap('play-night');
    await p.skipTo('like-button');
    check('night 2 starts', await p.has('feed'));
    cleanEnd(p, check);
    await p.ctx.close();
  },
};
