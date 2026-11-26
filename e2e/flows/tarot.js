// Packs with tarot cards (feed items) and the friends bar's drop zones, with real touch drags.
//   A shop pack shows 6 posts of your feed under its floating cards: select posts, then drag a tarot card into
//   the middle (USE shows there only while you hold one). Use it or lose it; other cards still take Confirm.
//   The friends bar: SELL shows while you drag a friend and closes when you drop it back in the bar.
// SHOTS=dir saves a screenshot of every case.
const path = require('path');
const { phone, cleanEnd, sel, finger, centreOf } = require('../lib');

const openPack = async (p) => {
  await p.tap('menu-continue');
  await p.waitFor('pack-modal');
  for (let i = 0; i < 30 && !(await p.has('pack-floating')); i++) {
    if (await p.has('pack-reveal')) await p.page.locator(sel('pack-reveal')).click({ timeout: 500 }).catch(() => {});
    await p.page.waitForTimeout(200);
  }
  await p.page.waitForTimeout(1200); // the cards are dealt
};
const shot = async (p, name) => { if (process.env.SHOTS) await p.page.screenshot({ path: path.join(process.env.SHOTS, `${name}.png`) }); };
const deckOf = async (p) => JSON.parse(await p.stored()).deck;
const postIds = (p) => p.page.evaluate(() => [...document.querySelectorAll('[data-testid^="pack-post-"]')].map((e) => e.getAttribute('data-testid').slice(10)));

module.exports = {
  name: 'tarot packs (select posts, drag a card onto USE) + friends bar drop zones',
  async run({ browser, url, saves, check }) {
    // ——— a mixed pack: Glow Up, Flash Filter, Hype It (tarot) + Espresso Shot, 2 picks ———
    const p = await phone(browser, url, { save: saves.tarot });
    const { page } = p;
    await openPack(p);
    const hand = await postIds(p);
    check('the pack shows 6 posts of your feed under its cards', hand.length === 6 && (await p.has('pack-hand')));
    check('no USE until you hold a card (the middle says Pick 2)', !(await p.has('pack-use')) && (await p.text('pack-pick-count')) === 'Pick 2');
    await shot(p, '01-pack-open');

    await p.tap(`pack-post-${hand[0]}`);
    await p.tap(`pack-post-${hand[1]}`);
    const selected = await page.locator('[data-testid^="pack-post-"][data-testid$="-on"]').count();
    check('tapping posts selects them', selected === 2);
    await shot(p, '02-posts-selected');

    // tap a tarot card: USE shows in the middle; the selected posts show what they'd become
    await page.locator(sel('float-glowup')).click();
    await p.waitFor('pack-use');
    check('tapping Glow Up: USE in the middle, ready (2 posts, up to 3)', (await p.text('pack-use-hint')) === 'Tap to use' && (await p.text('pack-hand-hint')).startsWith('Glow Up'));
    await shot(p, '03-card-tapped-use-ready');
    await page.locator(sel('float-glowup')).click(); // put it back
    await p.gone('pack-use');

    // hold Flash Filter (1 post) with 2 posts selected: USE says so and won't take it
    const f = finger(p);
    const flash = await centreOf(p, 'float-filter-flash');
    const mid = await centreOf(p, 'pack-pick-count');
    await f.down(flash.x, flash.y);
    await f.move(mid.x, mid.y);
    await p.waitFor('pack-use');
    check('holding Flash over the middle with 2 posts: "Only 1 post"', (await p.text('pack-use-hint')) === 'Only 1 post');
    await shot(p, '04-drag-blocked-too-many-posts');
    await f.up();
    await page.waitForTimeout(500);
    check('dropped there anyway: nothing happens (the card goes back)', await p.has('float-filter-flash'));

    // one post: drag Flash into the middle → used on it
    await p.tap(`pack-post-${hand[1]}`);
    const flash2 = await centreOf(p, 'float-filter-flash');
    await f.down(flash2.x, flash2.y);
    await f.move(mid.x, mid.y);
    await page.waitForTimeout(150);
    check('holding Flash over the middle with 1 post: "Drop it here"', (await p.text('pack-use-hint')) === 'Drop it here');
    await shot(p, '05-drag-over-use');
    await f.up();
    await page.waitForTimeout(1300); // the card bursts, then the post shines
    await shot(p, '06-used-post-shines');
    await page.waitForFunction(() => document.querySelector('[data-testid="pack-pick-count"]')?.textContent === 'Pick 1', null, { timeout: 5000 }).catch(() => {});
    const deck = await deckOf(p);
    check('Flash went on the selected post (saved), and only there', deck.find((c) => c.id === hand[0]).filter === 'flash' && deck.filter((c) => c.filter === 'flash').length === 1);
    check('the card is gone, 1 pick left, the same 6 posts', !(await p.has('float-filter-flash')) && (await p.text('pack-pick-count')) === 'Pick 1' && (await postIds(p)).join() === hand.join());
    check('a tarot card from a pack never goes to the bag', !JSON.parse(await p.stored()).items.includes('filter-flash'));
    await shot(p, '07-after-use');

    // the other cards: Confirm as usual (Espresso goes to the bag), the last pick closes the pack
    await page.locator(sel('float-espresso')).click();
    await p.tap('pack-confirm');
    await p.gone('pack-modal', 6000);
    check('Espresso Shot (not a tarot card): Confirm puts it in the bag', JSON.parse(await p.stored()).items.includes('espresso'));

    // ——— the friends bar: SELL while dragging; dropped back in the bar it closes ———
    await p.tap('start-night');
    await p.tap('play-night');
    await p.skipTo('like-button');
    const plug = await centreOf(p, 'bar-friend-plug');
    await f.down(plug.x, plug.y);
    await f.move(plug.x + 46, plug.y + 2);
    await p.waitFor('zone-sell');
    check('dragging a friend along the bar: SELL shows', true);
    await shot(p, '08-friend-drag-sell-open');
    await f.up();
    await page.waitForTimeout(300);
    check('dropped back in the bar: SELL closes (the bug)', !(await p.has('drop-zones')));
    await shot(p, '09-friend-dropped-in-bar-closed');
    const sell = await centreOf(p, 'bar-friend-cloutchaser');
    await f.down(sell.x, sell.y);
    await f.move(sell.x, sell.y + 110);
    await page.waitForTimeout(150);
    await shot(p, '10-friend-over-sell');
    await f.up();
    await page.waitForTimeout(400);
    check('dropped on SELL: sold, and SELL closes', !JSON.parse(await p.stored()).friends.includes('cloutchaser') && !(await p.has('drop-zones')));
    cleanEnd(p, check);
    await p.ctx.close();

    // ——— a pack of tarot cards only: no Confirm; a card that changes nothing says so ———
    const q = await phone(browser, url, { save: saves['tarot-only'] });
    await openPack(q);
    check('tarot cards only: no Confirm (use them or skip)', !(await q.has('pack-confirm')) && (await q.has('pack-skip')));
    await shot(q, '11-tarot-only-pack');
    const pets = (await postIds(q)).find((id) => id.startsWith('pets-'));
    if (pets) {
      await q.tap(`pack-post-${pets}`);
      await q.page.locator(sel('float-rebrand-pets')).click();
      await q.waitFor('pack-use');
      check('Rebrand: Pets on a Pets post: "No change on these"', (await q.text('pack-use-hint')) === 'No change on these');
      await shot(q, '12-no-change');
    } else check('(no Pets post shown: skipped the no-change case)', true);
    cleanEnd(q, check);
    await q.ctx.close();
  },
};
