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
  const first = (pre) => p.page.evaluate((x) => [...document.querySelectorAll(`[data-testid^="${x}"]`)].map((e) => e.getAttribute('data-testid')).find((id) => !/-b\d+$/.test(id) && !id.startsWith('offer-v')), pre);
  const offer = await first('offer-');
  await held(p, offer, NEUTRAL, '01-shop-offer', 'an offer held');
  await held(p, offer, 'profile-row', '02-shop-offer-over-buy', 'the same, over BUY');
  const pack = await first('pack-pack-');
  await held(p, pack, NEUTRAL, '03-shop-pack', 'a pack held');
  await held(p, pack, 'profile-row', '04-shop-pack-over-open', 'the same, over OPEN');
  await p.ctx.close();

  // ——— a pack ———
  p = await phone(browser, url, { save: save('boost-pack') });
  await p.tap('menu-continue');
  await p.waitFor('shop-pack');
  await p.page.waitForTimeout(1500);
  const boost = await p.page.evaluate(() => document.querySelector('[data-testid^="shop-card-"]')?.getAttribute('data-testid'));
  await held(p, boost, NEUTRAL, '05-pack-boost-card', 'Boost pack: a card held');
  await held(p, boost, 'profile-row', '06-pack-boost-card-over-use', 'the same, over USE');
  await p.ctx.close();

  fs.writeFileSync(path.join(out, 'index.txt'), list.join('\n') + '\n');
  console.log(list.join('\n'));
  await browser.close();
  server.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
