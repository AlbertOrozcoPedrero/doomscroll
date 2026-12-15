// The shop with drag and drop (real touch drags). Drop zones ease in where the thing goes:
//   BUY / OPEN over the friends / items bar, BUY & USE at the bottom (item offers), SELL over your clout,
//   USE under the bar (bag items that work in the shop); a pack opens (its opening plays) in place of the grid:
//   ADD FRIEND / TO YOUR BAG over the bar, USE in the middle. Details are popovers pointing at their origin.
// Then, at night, the bar's own SELL under it still works.
// SHOTS=dir saves a 2× screenshot of every case.
const path = require('path');
const { phone, cleanEnd, finger, centreOf, dragTo } = require('../lib');

const shot = async (p, name) => { if (process.env.SHOTS) await p.page.screenshot({ path: path.join(process.env.SHOTS, `${name}.png`) }); };
const stored = async (p) => JSON.parse(await p.stored());
const postIds = (p) => p.page.evaluate(() => [...document.querySelectorAll('[data-testid^="pack-post-"]')].map((e) => e.getAttribute('data-testid').slice(10)).filter((id) => !id.endsWith('-on')));
const firstTile = (p, prefix) => p.page.evaluate((pre) => [...document.querySelectorAll(`[data-testid^="${pre}"]`)].map((e) => e.getAttribute('data-testid')).find((id) => !/-b\d+$/.test(id)), prefix);
const levels = (s) => Object.values(s.upgrades).reduce((a, v) => a + v, 0);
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
/** a mouse hold (desktop Chrome turns a held touch into its own context menu; on the phone it's a long-press) */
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

async function longPress(p, testId) {
  const c = await centreOf(p, testId);
  await p.page.mouse.move(c.x, c.y);
  await p.page.mouse.down();
  await p.page.waitForTimeout(600);
  await p.page.mouse.up();
  await p.page.waitForTimeout(300);
}

module.exports = {
  name: 'shop: drag to buy / buy & use / sell / use / open; packs in place of the grid; popovers',
  async run({ browser, url, saves, check }) {
    // ——— the shop ———
    const p = await phone(browser, url, { save: saves.shop });
    const { page } = p;
    await p.tap('menu-continue');
    await p.waitFor('shop-grid');
    await page.waitForTimeout(800);
    check('the friends / items bar is where the tabs were; ••• opens your algorithm', (await p.has('friends-items-bar')) && (await p.has('algorithm-button')));
    await shot(p, '01-shop');

    await p.tap('offer-oUp');
    await p.waitFor('detail-offer-oUp');
    await page.waitForTimeout(450);
    check('tap an offer: a popover on it (no overlay), with how to buy', (await p.has('drag-hint')) && !(await p.has('offer-sheet')));
    await shot(p, '02-offer-popover');
    // one tap on another offer: the open popover closes and that one's opens (no tap spent closing)
    await p.tap('offer-oEsp');
    await page.waitForTimeout(300);
    check('a popover is open: one tap on another offer opens that one', (await p.has('detail-offer-oEsp')) && !(await p.has('detail-offer-oUp')));
    await p.tap('offer-oEsp');
    await page.waitForTimeout(300);
    check('tap it again: closed', !(await p.has('detail-offer-oEsp')));

    const bar = await centreOf(p, 'friends-items-bar');
    // zones in one row: the main one on the left 2/3, USE on the right 1/3 (over the bar / above it)
    const W = await page.evaluate(() => innerWidth);
    const useX = 12 + ((W - 24 - 8) * 2) / 3 + 8 + (W - 24 - 8) / 6;
    const mainX = 12 + (W - 24 - 8) / 3;
    const buyAt = { x: mainX, y: bar.y };
    const useOverBar = { x: useX, y: bar.y };
    await dragTo(p, 'offer-oUp', buyAt, {
      hold: HOLD,
      before: async () => {
        check('an item offer over the bar: BUY (keep it, 2/3)', (await p.text('zone-shop-buy')).startsWith('BUY'));
        check('…and USE beside it (1/3: buy and use)', (await p.text('zone-shop-buy-use')).startsWith('USE'));
        await shot(p, '03-item-offer-over-buy');
      },
    });
    const s1 = await stored(p);
    check('dropped on BUY: in your bag', s1.items.includes('upgradetoken'));
    // USE (buy and use): the Espresso offer (night only): greyed, it still says USE, nothing happens
    await dragTo(p, 'offer-oEsp', useOverBar, {
      hold: HOLD,
      before: async () => {
        check('Espresso over USE: greyed, still "USE"', (await p.text('zone-shop-buy-use')) === 'USE');
        await shot(p, '04-buy-use-blocked-night-item');
      },
    });
    check('…nothing bought', !(await stored(p)).shop.offers.find((o) => o.id === 'oEsp').sold);
    // USE: a Friend Request offer → bought, a new friend right away (never in the bag)
    const f0 = (await stored(p)).friends.length;
    const bag0 = (await stored(p)).items.length;
    await dragTo(p, 'offer-oFr', useOverBar, {
      hold: HOLD,
      before: async () => {
        check('Friend Request over USE: lit', (await p.text('zone-shop-buy-use')) === 'USE');
        await shot(p, '04b-buy-and-use');
      },
    });
    const s1b = await stored(p);
    check('bought and used: a new friend, nothing added to the bag', s1b.friends.length === f0 + 1 && s1b.items.length === bag0 && (await p.has('shop-got')));
    await page.waitForTimeout(2300);

    // use a bag item in the shop: the Upgrade Token (switch the bar to items)
    await p.tap('bar-switch');
    await page.waitForTimeout(500);
    // a bag item's zones: above the bar (over your clout): USE 2/3, SELL 1/3
    const top = await centreOf(p, 'balance');
    const under = { x: mainX, y: top.y }; // (USE: the left 2/3; SELL: the right 1/3)
    const up0 = levels(await stored(p));
    const tok = (await stored(p)).items.indexOf('upgradetoken');
    await dragTo(p, `bar-item-tile-${tok}`, under, {
      before: async () => {
        check('dragging a bag item: SELL and USE above the bar, USE lit (it works in the shop)', (await p.text('zone-shop-use')) === 'USE' && (await p.has('zone-shop-sell')));
        await shot(p, '05-bag-item-over-use');
      },
    });
    await page.waitForTimeout(200);
    check('Upgrade Token used: +1 account level, a note says what', levels(await stored(p)) === up0 + 1 && (await p.has('shop-got')));
    await shot(p, '06-used-you-got');
    await page.waitForTimeout(2300);

    const esp = (await stored(p)).items.indexOf('espresso');
    await dragTo(p, `bar-item-tile-${esp}`, under, {
      before: async () => {
        check('a night item (Espresso): USE shows greyed, still "USE"', (await p.text('zone-shop-use')) === 'USE');
        await shot(p, '07-bag-item-use-blocked');
      },
    });
    // a short hold, no move: picked up where it is, its zones show
    await hold(p, `bar-item-tile-${esp}`, async () => {
      check('hold a bar item a moment: its drop zones show (no need to move it)', (await p.has('zone-shop-sell')) && (await p.has('zone-shop-use')));
    });
    check('let go where it was: zones close, still in the bag', !(await p.has('zone-shop-sell')) && (await stored(p)).items.includes('espresso'));
    await p.tap(`bar-item-tile-${esp}`);
    await page.waitForTimeout(500);
    check('tap a bag item: a popover on it, like a friend\'s', await p.has('item-tip-espresso'));
    await shot(p, '08-bag-item-popover');
    // (left open: picking up the next thing closes it)

    // sell a friend: up onto your clout
    await p.tap('bar-switch');
    await page.waitForTimeout(500);
    check('tapping something else closes the open popover (and does its thing)', !(await p.has('item-tip-espresso')) && (await p.has('bar-friend-plug')));
    await hold(p, 'bar-friend-plug', async () => {
      check('hold a friend a moment: SELL shows', await p.has('zone-shop-sell'));
    });
    check('let go: still your friend', (await stored(p)).friends.includes('plug') && !(await p.has('zone-shop-sell')));
    await dragTo(p, 'bar-friend-plug', await centreOf(p, 'balance'), {
      before: async () => {
        check('a friend dragged up: SELL over your clout and the Night button', (await p.text('zone-shop-sell')).startsWith('SELL'));
        await shot(p, '09-friend-over-sell');
      },
    });
    check('sold', !(await stored(p)).friends.includes('plug'));

    // the Mystery Pack from the bag: USE → a random pack opens (its opening plays)
    await p.tap('bar-switch');
    await page.waitForTimeout(500);
    const mp = (await stored(p)).items.indexOf('mysterypack');
    await dragTo(p, `bar-item-tile-${mp}`, under);
    await shot(p, '10-pack-opening');
    await throughOpening(p, check, 'a Mystery Pack used from the bag');
    check('…a random pack opens in place of the grid', !(await p.has('shop-grid')));
    await shot(p, '11-pack-in-place-of-grid');
    await p.tap('pack-skip');
    await p.waitFor('shop-grid');

    // a pack from the grid: hold, drag onto the bar → OPEN
    const pack = await firstTile(p, 'pack-pack-');
    await dragTo(p, pack, bar, {
      hold: HOLD,
      before: async () => {
        check('a pack over the bar: OPEN', (await p.text('zone-shop-buy')).startsWith('OPEN'));
        await shot(p, '12-pack-over-open');
      },
    });
    await throughOpening(p, check, 'a pack bought');
    await p.tap('pack-skip');
    await p.tap('algorithm-button');
    await page.waitForTimeout(700);
    await shot(p, '13-algorithm-sheet');
    cleanEnd(p, check);
    await p.ctx.close();

    // ——— an Edit pack: drawn cards, posts that rise, popovers, tarot + a bag feed item ———
    const q = await phone(browser, url, { save: saves.tarot });
    await q.tap('menu-continue');
    await q.waitFor('shop-pack');
    await q.page.waitForTimeout(1200);
    const hand = await postIds(q);
    check('Edit pack: cards show their name (no effect text), 8 posts', hand.length === 8 && (await q.text('shop-card-glowup')).includes('Glow Up'));
    await q.tap(`pack-post-${hand[0]}`);
    await q.tap(`pack-post-${hand[1]}`);
    await q.page.waitForTimeout(400);
    check('tapped posts rise (no ring)', (await q.has(`pack-post-${hand[0]}-on`)) && (await q.has(`pack-post-${hand[1]}-on`)));
    await shot(q, '14-edit-pack-posts-selected');
    await q.tap('shop-card-glowup');
    await q.waitFor('detail-card-glowup');
    await q.page.waitForTimeout(450); // (it fades in)
    await shot(q, '15-card-popover');
    await hold(q, 'shop-card-hypeit', async () => {
      check('hold a card a moment: USE shows (and the open popover closed)', (await q.has('zone-pack-take')) && !(await q.has('detail-card-glowup')));
    });
    check('let go: nothing used, USE gone', (await q.has('shop-card-hypeit')) && !(await q.has('zone-pack-take')));
    await longPress(q, `pack-post-${hand[3]}`);
    await q.page.waitForTimeout(400);
    check('long-press a post (a popover open): what it is and what it gives, the card\'s closed', (await q.has(`post-info-${hand[3]}`)) && !(await q.has('detail-card-glowup')));
    await shot(q, '16-post-info');
    await q.tap('shop-pack-picks'); // (a tap elsewhere closes it: it sits over the cards)
    await q.page.waitForTimeout(200);
    // reorder: a post dragged along its row, a card along the hand
    const xOf = async (id) => (await centreOf(q, id)).x;
    const p0 = `pack-post-${hand[0]}`;
    const target = await centreOf(q, `pack-post-${hand[5]}`); // (2nd row, 2nd)
    await dragTo(q, p0, { x: target.x, y: target.y + 4 });
    await q.page.waitForTimeout(500);
    const now = await centreOf(q, p0);
    check('drag a post (2 rows of 4) to another place: it moves there, the others make room', Math.abs(now.x - target.x) < 8 && Math.abs(now.y - target.y) < 24 && (await xOf(`pack-post-${hand[1]}`)) < (await xOf(`pack-post-${hand[2]}`)));
    const gx = await xOf('shop-card-glowup');
    await dragTo(q, 'shop-card-glowup', { x: (await xOf('shop-card-hypeit')) + 10, y: (await centreOf(q, 'shop-card-hypeit')).y });
    await q.page.waitForTimeout(400);
    check('drag a card along the hand: it moves there; nothing used', (await xOf('shop-card-glowup')) > (await xOf('shop-card-hypeit')) && (await xOf('shop-card-hypeit')) < gx + 200 && (await q.has('shop-card-glowup')));
    // USE for this pack's cards: over the bar (as for every pack); a bag item's USE: above the bar
    const mid = await centreOf(q, 'friends-items-bar');
    await dragTo(q, 'shop-card-filter-bw', mid, {
      before: async () => {
        check('Black & White (1 post) over USE with 2 posts: "Only 1 post"', (await q.text('pack-take-words')) === 'Only 1 post');
        await shot(q, '17-use-blocked');
      },
    });
    await dragTo(q, 'shop-card-glowup', mid, {
      before: async () => {
        check('Glow Up over USE: "USE"', (await q.text('pack-take-words')) === 'USE');
        await shot(q, '18-use-ready');
      },
    });
    await q.page.waitForTimeout(700);
    await shot(q, '19-used-card-crumbles');
    await q.page.waitForTimeout(1000);
    const d = (await stored(q)).deck;
    check('Glow Up: both posts Rare, 1 pick left', d.find((c) => c.id === hand[0]).rarity === 'rare' && d.find((c) => c.id === hand[1]).rarity === 'rare' && (await q.text('shop-pack-picks')) === 'Pick 1');
    await q.tap('bar-switch');
    await q.page.waitForTimeout(500);
    await q.tap(`pack-post-${hand[2]}`);
    const above = await centreOf(q, 'balance');
    await dragTo(q, 'bar-item-tile-0', above, {
      before: async () => {
        check('a bag feed item (Gold Hour) with posts showing: only USE (full width, no SELL), "USE"', (await q.text('zone-shop-use')) === 'USE' && !(await q.has('zone-shop-sell')));
        await shot(q, '20-bag-feed-item-over-use');
      },
    });
    await q.page.waitForTimeout(1300);
    const s2 = await stored(q);
    check('Gold Hour on the post; out of the bag; no pick spent', s2.deck.find((c) => c.id === hand[2]).filter === 'goldhour' && !s2.items.includes('filter-goldhour') && (await q.text('shop-pack-picks')) === 'Pick 1');
    cleanEnd(q, check);
    await q.ctx.close();

    // ——— a Hashtag pack ———
    const h = await phone(browser, url, { save: saves['tarot-only'] });
    await h.tap('menu-continue');
    await h.waitFor('shop-pack');
    await h.page.waitForTimeout(1200);
    check('Hashtag pack: On Repeat, Go Viral, 8 posts', (await h.has('shop-card-onrepeat')) && (await h.has('shop-card-goviral')) && (await postIds(h)).length === 8);
    await shot(h, '21-hashtag-pack');
    cleanEnd(h, check);
    await h.ctx.close();

    // ——— a Friend Requests pack with your bar full: sell one first ———
    const r = await phone(browser, url, { save: saves['friends-pack'] });
    await r.tap('menu-continue');
    await r.waitFor('shop-pack');
    await r.page.waitForTimeout(1200);
    const rbar = await centreOf(r, 'friends-items-bar');
    await dragTo(r, 'shop-card-dad', rbar, {
      before: async () => {
        check('friends full: "No room: sell a friend"', (await r.text('zone-pack-take')).includes('No room'));
        await shot(r, '22-add-friend-no-room');
      },
    });
    await dragTo(r, 'bar-friend-plug', await centreOf(r, 'balance'));
    await dragTo(r, 'shop-card-dad', rbar, {
      before: async () => {
        check('a friend sold: ADD FRIEND', (await r.text('zone-pack-take')) === 'ADD FRIEND');
        await shot(r, '23-add-friend');
      },
    });
    check('Dad joined; the pack closed', (await stored(r)).friends.includes('dad') && !(await r.has('shop-pack')));

    // ——— at night: the bar's SELL right above it (as in the shop) ———
    await r.tap('start-night');
    await r.tap('play-night');
    await r.skipTo('like-button');
    const f = finger(r);
    const a = await centreOf(r, 'bar-friend-cloutchaser');
    await f.down(a.x, a.y);
    await f.move(a.x + 46, a.y + 2);
    await r.waitFor('zone-night-sell');
    const z = await centreOf(r, 'zone-night-sell');
    check('night: a friend held: SELL above the bar, full width', z.y < a.y && !(await r.has('zone-night-use')));
    await shot(r, '24-night-friend-drag-sell');
    await f.up();
    await r.page.waitForTimeout(400);
    check('night: dropped back in the bar, SELL closes, still your friend', !(await r.has('zone-night-sell')) && (await stored(r)).friends.includes('cloutchaser'));
    cleanEnd(r, check);
    await r.ctx.close();
  },
};
