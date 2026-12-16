// The shop with drag and drop (real touch drags). Drop zones ease in over your profile row: BUY for an offer,
// OPEN for a pack; a pack opens (its opening plays) in place of the grid and its cards go up onto USE.
// Details are popovers pointing at their origin.
// SHOTS=dir saves a 2× screenshot of every case.
const path = require('path');
const { phone, cleanEnd, finger, centreOf, dragTo } = require('../lib');

const shot = async (p, name) => { if (process.env.SHOTS) await p.page.screenshot({ path: path.join(process.env.SHOTS, `${name}.png`) }); };
const stored = async (p) => JSON.parse(await p.stored());
const tiles = (p, prefix) => p.page.evaluate((pre) => [...document.querySelectorAll(`[data-testid^="${pre}"]`)].map((e) => e.getAttribute('data-testid')).filter((id) => !/-b\d+$/.test(id)), prefix);
const catLevels = (s) => [...Object.values(s.catSeen), ...Object.values(s.catLike)].reduce((a, v) => a + v, 0);
/** every level the save has: account upgrades and category levels */
const levels = (s) => Object.values(s.upgrades).reduce((a, v) => a + v, 0) + catLevels(s);
const HOLD = 350;
/** a pack just opened: its opening plays; tap through it to the cards */
async function throughOpening(p, check, name) {
  await p.waitFor('pack-opening');
  check(`${name}: the pack opening plays`, true);
  await p.page.waitForTimeout(500);
  await p.tap('pack-reveal');
  await p.waitFor('shop-pack');
  await p.page.waitForTimeout(900);
}
/** a finger held on it a moment, not moving; `during()` while still down */
async function hold(p, testId, during) {
  const f = finger(p);
  const c = await centreOf(p, testId);
  await f.down(c.x, c.y);
  await p.page.waitForTimeout(350);
  await during();
  await f.up();
  await p.page.waitForTimeout(300);
}

module.exports = {
  name: 'shop: drag to buy / open; packs in place of the grid, their cards onto USE; popovers',
  async run({ browser, url, saves, check }) {
    // ——— the shop ———
    const p = await phone(browser, url, { save: saves.shop });
    const { page } = p;
    await p.tap('menu-continue');
    // stage 1, Friends: a list of friends to ADD; then on to the grid
    await p.waitFor('friend-shop');
    await page.waitForTimeout(600);
    await shot(p, '00-friends');
    const firstAdd = await page.evaluate(() => document.querySelector('[data-testid^="add-"]')?.getAttribute('data-testid'));
    const before = (await stored(p)).friends.length;
    await p.tap(firstAdd);
    check('Friends: ADD puts the friend in your bar', (await stored(p)).friends.length === before + 1);
    check('Friends: on to her new message, badged 1', await p.has('gift-badge'));
    await p.tap('to-shop');
    await p.waitFor('gift-answers');
    check('Gift: only forward (no way back), and no Night before the free gift', !(await p.has('to-friends')) && !(await p.has('gift-night')));
    await shot(p, '01-gift-hello');
    await p.tap('gift-answer-0');
    await p.waitFor('gift-boxes'); // her messages arrive one by one
    await page.waitForTimeout(800);
    await shot(p, '02-gift');
    const box = (await stored(p)).shop.gift.boxes[0].id;
    await p.tap(`gift-${box}`);
    await p.waitFor('gift-reply');
    check('Gift: Night shows once the free gift is open', await p.has('gift-night'));
    check('Gift: the first box is free and what was inside waits for tonight', (await stored(p)).nextNightBuffs.some((bf) => bf.friend));
    await shot(p, '03-gift-open');
    check('Gift is the last stage: no way on to a shop', !(await p.has('to-shop')));
    // the old grid (packs, boosts) isn't reachable in the game any more; its code is still tested from here,
    // by putting the save on that stage
    await page.evaluate(() => {
      const k = 'doomscroll/save/v3';
      const raw = JSON.parse(localStorage.getItem(k));
      (raw.save ?? raw).shop.stage = 'shop';
      localStorage.setItem(k, JSON.stringify(raw));
    });
    await page.reload();
    await p.tap('menu-continue');
    await p.waitFor('shop-grid');
    await page.waitForTimeout(800);
    check('the shop: your profile on top, the grid, ••• opens your algorithm', (await p.has('profile-row')) && (await p.has('algorithm-button')));
    await shot(p, '01-shop');

    const offers = (await tiles(p, 'offer-')).filter((id) => !id.startsWith('offer-v'));
    const [o1, o2] = offers;
    check('the shop has offers', !!o1 && !!o2);
    await p.tap(o1);
    await p.waitFor(`detail-${o1}`);
    await page.waitForTimeout(450);
    check('tap an offer: a popover on it (no overlay), with how to buy', (await p.has('drag-hint')) && !(await p.has('offer-sheet')));
    await shot(p, '02-offer-popover');
    // one tap on another offer: the open popover closes and that one's opens (no tap spent closing)
    await p.tap(o2);
    await page.waitForTimeout(300);
    check('a popover is open: one tap on another offer opens that one', (await p.has(`detail-${o2}`)) && !(await p.has(`detail-${o1}`)));
    await p.tap(o2);
    await page.waitForTimeout(300);
    check('tap it again: closed', !(await p.has(`detail-${o2}`)));

    // an offer: hold, drag up onto your profile → BUY
    const profile = await centreOf(p, 'profile-row');
    await hold(p, o1, async () => {
      check('hold an offer a moment: BUY shows (no need to move it)', await p.has('zone-shop-buy'));
    });
    check('let go where it was: BUY closes, nothing bought', !(await p.has('zone-shop-buy')) && !(await stored(p)).shop.offers.find((o) => `offer-${o.id}` === o1).sold);
    const up0 = levels(await stored(p));
    await dragTo(p, o1, profile, {
      hold: HOLD,
      before: async () => {
        check('an offer over your profile: BUY', (await p.text('zone-shop-buy')).startsWith('BUY'));
        await shot(p, '03-offer-over-buy');
      },
    });
    await page.waitForTimeout(300);
    check('dropped on BUY: bought, +1 level', levels(await stored(p)) === up0 + 1 && (await stored(p)).shop.offers.find((o) => `offer-${o.id}` === o1).sold);

    // a pack from the grid: hold, drag up onto your profile → OPEN
    const [pack] = await tiles(p, 'pack-pack-');
    await dragTo(p, pack, profile, {
      hold: HOLD,
      before: async () => {
        check('a pack over your profile: OPEN', (await p.text('zone-shop-buy')).startsWith('OPEN'));
        await shot(p, '04-pack-over-open');
      },
    });
    await throughOpening(p, check, 'a pack bought');
    check('…it opens in place of the grid', !(await p.has('shop-grid')) && (await p.has('profile-row')));
    await shot(p, '05-pack-in-place-of-grid');
    await p.tap('pack-skip');
    await p.waitFor('shop-grid');
    await p.tap('algorithm-button');
    await page.waitForTimeout(700);
    await shot(p, '06-algorithm-sheet');
    cleanEnd(p, check);
    await p.ctx.close();

    // ——— a Boost pack: drawn cards, popovers, reorder, USE ———
    const q = await phone(browser, url, { save: saves['boost-pack'] });
    await q.tap('menu-continue');
    await q.waitFor('shop-pack');
    await q.page.waitForTimeout(1200);
    const cards = await tiles(q, 'shop-card-');
    check('Boost pack: 3 cards, Pick 2', cards.length === 3 && (await q.text('shop-pack-picks')) === 'Pick 2');
    await q.tap(cards[0]);
    await q.waitFor(`detail-card-${cards[0].slice('shop-card-'.length)}`);
    await q.page.waitForTimeout(450); // (it fades in)
    check('tap a card: its popover, with how to use it', await q.has('drag-hint'));
    await shot(q, '07-card-popover');
    await hold(q, cards[1], async () => {
      check('hold a card a moment: USE shows (and the open popover closed)', (await q.has('zone-pack-take')) && !(await q.has(`detail-card-${cards[0].slice('shop-card-'.length)}`)));
    });
    check('let go: nothing used, USE gone', (await q.has(cards[1])) && !(await q.has('zone-pack-take')));
    // reorder: a card dragged along the hand
    const xOf = async (id) => (await centreOf(q, id)).x;
    const x0 = await xOf(cards[0]);
    await dragTo(q, cards[0], { x: (await xOf(cards[2])) + 10, y: (await centreOf(q, cards[2])).y });
    await q.page.waitForTimeout(400);
    check('drag a card along the hand: it moves there; nothing used', (await xOf(cards[0])) > x0 && (await q.has(cards[0])));
    // USE: up onto your profile
    const lv0 = catLevels(await stored(q));
    await dragTo(q, cards[1], await centreOf(q, 'profile-row'), {
      before: async () => {
        check('a card over your profile: USE', (await q.text('pack-take-words')) === 'USE');
        await shot(q, '08-card-over-use');
      },
    });
    await q.page.waitForTimeout(700);
    await shot(q, '09-used-card-crumbles');
    await q.page.waitForTimeout(1200);
    check('used: +1 category level, 1 pick left', catLevels(await stored(q)) === lv0 + 1 && (await q.text('shop-pack-picks')) === 'Pick 1');
    cleanEnd(q, check);
    await q.ctx.close();
  },
};
