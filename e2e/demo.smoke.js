// Plays the whole guided demo (How to Play → Play the guided demo) step by step, checks that
// actions outside the current step are blocked, and that the real run is back afterwards.
const { chromium, devices } = require('playwright');
const { emojiGuard } = require('./emojiGuard');
const http = require('http'), fs = require('fs'), path = require('path');
const root = process.env.WEB_DIR || '/tmp/export-web';
const server = http.createServer((req, res) => { let p = path.join(root, req.url.split('?')[0]); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html'); res.writeHead(200, { 'Content-Type': p.endsWith('.js') ? 'application/javascript' : 'text/html' }); fs.createReadStream(p).pipe(res); }).listen(8792);
let failed = false;
const check = (name, ok) => { console.log((ok ? '  ✔ ' : '  ✘ ') + name); if (!ok) failed = true; };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 14 Pro'], deviceScaleFactor: 1 }); const rawEmoji = await emojiGuard(ctx);
  const SAVE = fs.readFileSync(process.env.E2E_SAVE, 'utf8').trim();
  await ctx.addInitScript((v) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('doomscroll/save/v3', v); sessionStorage.setItem('seeded', '1'); } }, SAVE);
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://localhost:8792/'); await page.waitForTimeout(1500);
  const before = await page.locator('[data-testid="menu-continue"]').innerText();

  await page.locator('[data-testid="menu-how-to-play"]').click(); await page.waitForTimeout(700);
  check('How to play sheet opens', (await page.locator('[data-testid="play-demo"]').count()) > 0);
  await page.locator('[data-testid="play-demo"]').click(); await page.waitForTimeout(1500);
  await page.locator('[data-testid="stage-skip"]').click(); await page.waitForTimeout(1200);

  const T = (id) => page.locator(`[data-testid="${id}"]`).first();
  const stepId = async () => {
    const el = page.locator('[data-testid^="tour-step-"]').first();
    if (!(await el.count())) return null;
    return (await el.getAttribute('data-testid')).replace('tour-step-', '');
  };
  const centre = async (id) => { const bb = await T(id).boundingBox(); return bb && { x: bb.x + bb.width / 2, y: bb.y + bb.height / 2 }; };
  const likes = async () => (await T('like-button').innerText().catch(() => '')).trim();

  // actions per step (what a player would do)
  const act = {
    tap: async () => page.mouse.click(30, 120),
    swipe: async () => { await page.keyboard.press('ArrowDown'); },
    // classic layout: the bar in the HUD; bento: the tile on the post (its details hang off it)
    'open:active': async () => ((await T('active-banner').count()) ? T('active-banner') : T('active-tile')).click(),
    close: async () => {
      if (await T('active-banner').count()) return T('active-banner').click();
      const c = await centre('active-tile'); return page.mouse.click(c.x, c.y);
    },
    effects: async () => T('effects-why').click(),
    like: async () => T('like-button').click(),
    'open:share': async () => T('share-button').click(),
    share: async () => T('share-to-food-like').click(),
    report: async () => T('report-button').click(),
    follow: async () => T('follow-button').click(),
    save: async () => T('save-button').click(),
    install: async () => { await T('install-app').click(); await page.waitForSelector('[data-testid="mock-ad-close"]', { timeout: 10000 }); await T('mock-ad-close').click(); },
    'open:items': async () => T('open-items').click(),
    useItem: async () => T('use-item-1').click(),
    'open:sleepAsk': async () => T('go-to-sleep').click(),
    sleep: async () => T('confirm-ok').click(),
    wake: async () => T('wake-button').click(),
    offer: async () => T('offer-demo-of-1').click(),
    buy: async () => T('buy-demo-of-1').click(),
    'tab:algorithm': async () => T('tab-algorithm').click(),
    startNight: async () => T('start-night').click(),
  };
  const STEPS = require('child_process').execSync(`npx tsx -e "const {TOUR_STEPS}=require('./src/tour/tour');console.log(JSON.stringify(TOUR_STEPS.map(s=>[s.id,s.wait])))"`).toString();
  const waits = Object.fromEntries(JSON.parse(STEPS));

  let blockedChecked = false;
  const seen = [];
  for (let guard = 0; guard < 120; guard++) {
    // between scenes (outro, morning animation) there's no bubble: skip animations and wait
    let id = await stepId();
    for (let w = 0; !id && w < 30; w++) {
      const sk = page.locator('[data-testid="stage-skip"]');
      if (await sk.count()) await sk.first().click().catch(() => {});
      await page.waitForTimeout(500);
      id = await stepId();
    }
    if (!id) { check(`tour continues after ${seen.at(-1)}`, false); break; }
    if (seen.at(-1) !== id) {
      seen.push(id);
      if (process.env.TOUR_SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.TOUR_SHOTS}/${String(seen.length).padStart(2, '0')}-${id}.png` }); }
    }
    if (id === 'end') break;
    // one blocking check: during the Report step, tapping Like does nothing
    if (id === 'report' && !blockedChecked) {
      blockedChecked = true;
      const l0 = await likes();
      const c = await centre('like-button');
      await page.mouse.click(c.x, c.y); await page.waitForTimeout(300);
      check('actions outside the step are blocked (like during Report)', (await likes()) === l0 && (await stepId()) === 'report');
    }
    const wait = waits[id];
    await act[wait]().catch((e) => console.log(`    (${id}: ${e.message.split('\n')[0]})`));
    await page.waitForTimeout(wait === 'swipe' ? 700 : 600);
  }
  check(`walked the whole tour (${seen.length} steps)`, seen.at(-1) === 'end');
  await page.screenshot({ path: require('os').tmpdir() + '/smoke_demo_end.png' });
  await T('tour-menu').click(); await page.waitForTimeout(1000);
  check('back on the menu with the real run', (await page.locator('[data-testid="menu-continue"]').innerText().catch(() => '')) === before);
  check('no page errors', errors.length === 0);
  if (errors.length) console.log(errors);
  check('no raw 🧠 emoji in the UI', rawEmoji.size === 0); if (rawEmoji.size) console.log([...rawEmoji]);
  await b.close(); server.close();
  if (failed) process.exit(1);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
