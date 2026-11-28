// Screenshots of every drop zone, for a design review: node e2e/zone-shots.js [outDir]
// Needs the web build (npm run e2e builds it). Each shot holds something (a finger down, picked up by a short
// hold) at a neutral spot, or over a zone (hover), then moves away before lifting (nothing is dropped).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync } = require('child_process');
const { chromium } = require('playwright');
const { serve, phone, finger, centreOf } = require('./lib');

const webDir = process.env.WEB_DIR || path.join(os.tmpdir(), 'doomscroll-web');
const out = process.argv[2] || path.join(os.tmpdir(), 'zones');
fs.mkdirSync(out, { recursive: true });
const save = (v) => execSync(`npx tsx e2e/make-save.ts ${v}`).toString().trim();
process.env.SHOTS = '1'; // 2x screenshots

const NEUTRAL = { x: 200, y: 430 };
const list = [];

/** hold `testId`, go to `to` (a point or a zone's test id), screenshot as `name`, go back to neutral, lift */
async function held(p, testId, to, name, note) {
  const f = finger(p);
  const a = await centreOf(p, testId);
  await f.down(a.x, a.y);
  await p.page.waitForTimeout(320); // (a short hold picks it up)
  const at = typeof to === 'string' ? await centreOf(p, to) : to;
  await f.move(at.x, at.y, 10);
  await p.page.waitForTimeout(350);
  await p.page.screenshot({ path: path.join(out, `${name}.png`) });
  list.push(`${name}: ${note}`);
  await f.move(-50, NEUTRAL.y, 6); // off screen: no zone there
  await f.up();
  await p.page.waitForTimeout(400);
}

(async () => {
  const server = serve(webDir, 8797);
  const browser = await chromium.launch();
  const url = 'http://localhost:8797';

  // ——— the shop ———
  let p = await phone(browser, url, { save: save('shop') });
  await p.tap('menu-continue');
  await p.waitFor('shop-grid');
  await p.page.waitForTimeout(800);
  await held(p, 'offer-oUp', NEUTRAL, '01-shop-item-offer', 'an item offer (Upgrade Token) held');
  await held(p, 'offer-oUp', 'zone-shop-buy', '02-shop-item-offer-over-buy', 'the same, over BUY');
  await held(p, 'offer-oUp', 'zone-shop-buy-use', '03-shop-item-offer-over-buy-use', 'the same, over BUY & USE');
  await held(p, 'offer-oEsp', NEUTRAL, '04-shop-night-item-offer', 'a night item offer (Espresso) held');
  const voucher = await p.page.evaluate(() => [...document.querySelectorAll('[data-testid^="offer-"]')].map((e) => e.getAttribute('data-testid')).find((id) => !['offer-oUp', 'offer-oEsp', 'offer-oFr'].includes(id)));
  if (voucher) await held(p, voucher, NEUTRAL, '05-shop-voucher', 'a voucher (account upgrade) held');
  const pack = await p.page.evaluate(() => document.querySelector('[data-testid^="pack-"]')?.getAttribute('data-testid'));
  await held(p, pack, NEUTRAL, '06-shop-pack', 'a pack held');
  await held(p, 'bar-friend-plug', NEUTRAL, '07-shop-bar-friend', 'a friend from your bar held');
  const starter = await p.page.evaluate(() => document.querySelector('[data-testid^="bar-friend-"]')?.getAttribute('data-testid'));
  if (starter && starter !== 'bar-friend-plug') await held(p, starter, NEUTRAL, '08-shop-bar-starter-friend', 'your starting friend held');
  await p.tap('bar-switch');
  await p.page.waitForTimeout(500);
  await held(p, 'bar-item-tile-0', NEUTRAL, '09-shop-bag-item-usable', 'a bag item that works in the shop (Mystery Pack) held');
  await held(p, 'bar-item-tile-1', NEUTRAL, '10-shop-bag-item-night-only', 'a night item from the bag (Espresso) held');
  await p.ctx.close();

  // ——— packs ———
  p = await phone(browser, url, { save: save('tarot') });
  await p.tap('menu-continue');
  await p.waitFor('shop-pack');
  await p.page.waitForTimeout(1500);
  await held(p, 'shop-card-glowup', NEUTRAL, '11-pack-feed-card-no-posts', 'Edit pack: a feed card held, no posts selected');
  const posts = await p.page.evaluate(() => [...document.querySelectorAll('[data-testid^="pack-post-"]')].map((e) => e.getAttribute('data-testid')).filter((id) => !id.endsWith('-on')));
  await p.tap(posts[0]);
  await p.page.waitForTimeout(300);
  await held(p, 'shop-card-glowup', 'friends-items-bar', '12-pack-feed-card-over-use', 'the same with a post selected, over USE');
  await p.tap('bar-switch');
  await p.page.waitForTimeout(500);
  await held(p, 'bar-item-tile-0', NEUTRAL, '13-pack-bag-feed-item', 'Edit pack open: a feed item from your bag held');
  await p.ctx.close();

  p = await phone(browser, url, { save: save('boost-pack') });
  await p.tap('menu-continue');
  await p.waitFor('shop-pack');
  await p.page.waitForTimeout(1500);
  const boost = await p.page.evaluate(() => document.querySelector('[data-testid^="shop-card-"]')?.getAttribute('data-testid'));
  await held(p, boost, NEUTRAL, '14-pack-boost-card', 'Boost pack (no posts): a card held');
  await p.ctx.close();

  p = await phone(browser, url, { save: save('items-pack') });
  await p.tap('menu-continue');
  await p.waitFor('shop-pack');
  await p.page.waitForTimeout(1500);
  await held(p, 'shop-card-espresso', NEUTRAL, '15-pack-item-card', 'Item pack: an item card held');
  await p.ctx.close();

  p = await phone(browser, url, { save: save('friends-pack') });
  await p.tap('menu-continue');
  await p.waitFor('shop-pack');
  await p.page.waitForTimeout(1500);
  await held(p, 'shop-card-dad', NEUTRAL, '16-pack-friend-card-full', 'Friend pack, friends full: a friend card held');
  await p.ctx.close();

  // ——— the night ———
  p = await phone(browser, url, { save: save('shop') });
  await p.tap('menu-continue');
  await p.waitFor('start-night');
  await p.tap('start-night');
  await p.waitFor('play-night');
  await p.tap('play-night');
  await p.skipTo('like-button');
  await p.page.waitForTimeout(1200);
  await held(p, 'bar-friend-plug', NEUTRAL, '17-night-bar-friend', 'night: a friend from your bar held');
  await p.tap('bar-switch');
  await p.page.waitForTimeout(500);
  await held(p, 'bar-item-tile-1', NEUTRAL, '18-night-bar-item', 'night: an item from your bar held');
  await p.ctx.close();

  fs.writeFileSync(path.join(out, 'index.txt'), list.join('\n') + '\n');
  console.log(list.join('\n'));
  await browser.close();
  server.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
