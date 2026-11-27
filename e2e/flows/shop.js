// The shop with drag and drop (real touch drags). Drop zones show up where the thing goes:
//   BUY / OPEN over the friends / items bar (offers, packs, held from the grid), SELL over your clout,
//   a pack opens in place of the grid: ADD FRIEND / TO YOUR BAG over the bar, USE in the middle.
// Then, at night, the bar's own SELL under it still works (and closes when you drop back in the bar).
// SHOTS=dir saves a 2× screenshot of every case.
const path = require('path');
const { phone, cleanEnd, sel, finger, centreOf, dragTo } = require('../lib');

const shot = async (p, name) => { if (process.env.SHOTS) await p.page.screenshot({ path: path.join(process.env.SHOTS, `${name}.png`) }); };
const stored = async (p) => JSON.parse(await p.stored());
const postIds = (p) => p.page.evaluate(() => [...document.querySelectorAll('[data-testid^="pack-post-"]')].map((e) => e.getAttribute('data-testid').slice(10)).filter((id) => !id.endsWith('-on')));
const firstTile = (p, prefix) => p.page.evaluate((pre) => [...document.querySelectorAll(`[data-testid^="${pre}"]`)].map((e) => e.getAttribute('data-testid')).find((id) => !/-b\d+$/.test(id)), prefix);
const HOLD = 350;

module.exports = {
  name: 'shop: drag to buy / sell / open; packs in place of the grid; tarot + bag items on posts',
  async run({ browser, url, saves, check }) {
    // ——— the shop: the bar, buying, selling ———
    const p = await phone(browser, url, { save: saves.shop });
    const { page } = p;
    await p.tap('menu-continue');
    await p.waitFor('shop-grid');
    await page.waitForTimeout(800);
    check('the friends / items bar is where the tabs were; ••• opens your algorithm', (await p.has('friends-items-bar')) && !(await p.has('tab-friends')) && (await p.has('algorithm-button')));
    await shot(p, '01-shop');

    const s0 = await stored(p);
    const item = s0.shop.offers.find((o) => o.kind === 'items');
    await p.tap(`offer-${item.id}`);
    await p.waitFor('offer-sheet');
    check('tap an offer: its details, no Buy (a hint: hold and drag it onto your bar)', (await p.has('drag-hint')) && !(await p.has(`buy-${item.id}`)));
    await shot(p, '02-offer-details');
    await p.tap('offer-close');
    await page.waitForTimeout(400);

    const bar = await centreOf(p, 'friends-items-bar');
    await dragTo(p, `offer-${item.id}`, bar, {
      hold: HOLD,
      before: async () => {
        check('holding an offer over the bar: BUY with its price', (await p.text('zone-shop-buy')).startsWith('BUY'));
        await shot(p, '03-hold-offer-over-buy');
      },
    });
    const s1 = await stored(p);
    check('dropped on BUY: bought (in your bag, clout paid)', s1.items.includes(item.key) && s1.clout < s0.clout);

    // the bag is full now (3): another item offer → BUY says so
    const item2 = s1.shop.offers.find((o) => o.kind === 'items' && !o.sold);
    if (item2) {
      await dragTo(p, `offer-${item2.id}`, bar, {
        hold: HOLD,
        before: async () => {
          check('bag full: BUY says "Bag full: sell an item"', (await p.text('zone-shop-buy')).includes('Bag full'));
          await shot(p, '04-buy-blocked-bag-full');
        },
      });
    }

    // sell a friend: up onto your clout
    const top = await centreOf(p, 'balance');
    await dragTo(p, 'bar-friend-plug', top, {
      before: async () => {
        check('dragging a friend up: SELL over your clout and the Night button', (await p.text('zone-shop-sell')).startsWith('SELL'));
        await shot(p, '05-friend-over-sell');
      },
    });
    check('dropped on SELL: sold', !(await stored(p)).friends.includes('plug'));

    // a pack: hold it, drag it onto the bar → OPEN; it opens in place of the grid
    const pack = await firstTile(p, 'pack-pack-');
    await dragTo(p, pack, bar, {
      hold: HOLD,
      before: async () => {
        check('holding a pack over the bar: OPEN', (await p.text('zone-shop-buy')).startsWith('OPEN'));
        await shot(p, '06-hold-pack-over-open');
      },
    });
    await p.waitFor('shop-pack');
    check('the pack opens in place of the grid', !(await p.has('shop-grid')));
    await page.waitForTimeout(900);
    await shot(p, '07-pack-in-place-of-grid');
    await p.tap('pack-skip');
    await p.tap('algorithm-button');
    await page.waitForTimeout(700);
    await shot(p, '08-algorithm-sheet');
    cleanEnd(p, check);
    await p.ctx.close();

    // ——— an Edit pack: posts, tarot cards, a bag feed item ———
    const q = await phone(browser, url, { save: saves.tarot });
    await q.tap('menu-continue');
    await q.waitFor('shop-pack');
    await q.page.waitForTimeout(1000);
    const hand = await postIds(q);
    check('Edit pack: 6 posts of your feed under its cards', hand.length === 6);
    await shot(q, '09-edit-pack');
    await q.tap(`pack-post-${hand[0]}`);
    await q.tap(`pack-post-${hand[1]}`);
    const mid = await centreOf(q, 'shop-pack-hint');
    await dragTo(q, 'shop-card-filter-flash', mid, {
      before: async () => {
        check('Flash (1 post) over USE with 2 posts: "Only 1 post"', (await q.text('pack-use-hint')) === 'Only 1 post');
        await shot(q, '10-use-blocked-too-many-posts');
      },
    });
    check('dropped anyway: nothing happens', await q.has('shop-card-filter-flash'));
    await dragTo(q, 'shop-card-glowup', mid, {
      before: async () => {
        check('Glow Up (up to 3) over USE with 2 posts: "Drop it here"', (await q.text('pack-use-hint')) === 'Drop it here');
        await shot(q, '11-use-ready');
      },
    });
    await q.page.waitForTimeout(250);
    await shot(q, '12-used-posts-shine');
    await q.page.waitForTimeout(1200);
    let d = (await stored(q)).deck;
    check('Glow Up: both posts are Rare, 1 pick left', d.find((c) => c.id === hand[0]).rarity === 'rare' && d.find((c) => c.id === hand[1]).rarity === 'rare' && (await q.text('shop-pack-picks')) === 'Pick 1');
    // a feed item from the bag: switch the bar to items, select a post, drag Sharpen onto USE
    await q.tap('bar-switch');
    await q.page.waitForTimeout(500);
    await q.tap(`pack-post-${hand[2]}`);
    await dragTo(q, 'bar-item-tile-0', mid, {
      before: async () => {
        check('a bag feed item (Sharpen Filter) over USE: "Drop it here"', (await q.text('pack-use-hint')) === 'Drop it here');
        await shot(q, '13-bag-item-over-use');
      },
    });
    await q.page.waitForTimeout(1300);
    const s2 = await stored(q);
    check('Sharpen went on the post; out of the bag; no pick spent', s2.deck.find((c) => c.id === hand[2]).filter === 'sharpen' && !s2.items.includes('filter-sharpen') && (await q.text('shop-pack-picks')) === 'Pick 1');
    cleanEnd(q, check);
    await q.ctx.close();

    // ——— a Hashtag pack ———
    const h = await phone(browser, url, { save: saves['tarot-only'] });
    await h.tap('menu-continue');
    await h.waitFor('shop-pack');
    await h.page.waitForTimeout(1000);
    check('Hashtag pack: seals / Go Viral, 6 posts', (await h.has('shop-card-onrepeat')) && (await h.has('shop-card-goviral')) && (await postIds(h)).length === 6);
    await shot(h, '14-hashtag-pack');
    cleanEnd(h, check);
    await h.ctx.close();

    // ——— a Friend Requests pack with your bar full: sell one first ———
    const r = await phone(browser, url, { save: saves['friends-pack'] });
    await r.tap('menu-continue');
    await r.waitFor('shop-pack');
    await r.page.waitForTimeout(1000);
    const rbar = await centreOf(r, 'friends-items-bar');
    await dragTo(r, 'shop-card-dad', rbar, {
      before: async () => {
        check('friends full: the bar says "No room: sell a friend"', (await r.text('zone-pack-take')).includes('No room'));
        await shot(r, '15-add-friend-no-room');
      },
    });
    await dragTo(r, 'bar-friend-plug', await centreOf(r, 'balance'));
    await dragTo(r, 'shop-card-dad', rbar, {
      before: async () => {
        check('a friend sold: ADD FRIEND', (await r.text('zone-pack-take')) === 'ADD FRIEND');
        await shot(r, '16-add-friend');
      },
    });
    check('Dad joined; the pack closed (its pick)', (await stored(r)).friends.includes('dad') && !(await r.has('shop-pack')));

    // ——— at night: the bar's SELL under it; dropped back in the bar it closes ———
    await r.tap('start-night');
    await r.tap('play-night');
    await r.skipTo('like-button');
    const f = finger(r);
    const a = await centreOf(r, 'bar-friend-cloutchaser');
    await f.down(a.x, a.y);
    await f.move(a.x + 46, a.y + 2);
    await r.waitFor('zone-sell');
    await shot(r, '17-night-friend-drag-sell');
    await f.up();
    await r.page.waitForTimeout(300);
    check('night: dropped back in the bar, SELL closes', !(await r.has('drop-zones')));
    cleanEnd(r, check);
    await r.ctx.close();
  },
};
