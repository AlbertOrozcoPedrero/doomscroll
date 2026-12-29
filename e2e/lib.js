// Shared e2e plumbing: one static server + one browser for every flow; each flow gets a fresh phone context.
// Helpers wait for what they need (no fixed sleeps) so a flow is as fast as the app.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const { emojiGuard } = require('./emojiGuard');

const SAVE_KEY = 'doomscroll/save/v3';
const FLOW_TIMEOUT = 150000;

function serve(root, port) {
  return http
    .createServer((req, res) => {
      let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
      if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html');
      const type = p.endsWith('.js') ? 'application/javascript' : p.endsWith('.css') ? 'text/css' : p.endsWith('.html') ? 'text/html' : p.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': type });
      fs.createReadStream(p).pipe(res);
    })
    .listen(port);
}

const sel = (id) => (/[\^$*]$/.test(id) ? `[data-testid${id.slice(-1)}="${id.slice(0, -1)}"]` : `[data-testid="${id}"]`);

/** The app's code with a night's goal of 1 dopamine on day 1 (balance → target.base): any hand wins it */
const GOAL = /(\btarget:\s*\{\s*base:\s*)\d+/g;
async function easyGoal(ctx, seen) {
  await ctx.route(/\.js(\?|$)/, async (route) => {
    const res = await route.fetch();
    const body = await res.text();
    await route.fulfill({ response: res, body: body.replace(GOAL, (_, at) => (seen.n++, `${at}1`)) });
  });
}

/** Opens a phone page. `save`: a save JSON string seeded once (a reload keeps what the app wrote).
 *  `slow`: every picture takes this many ms (a slow connection).
 *  `easy`: the first night can't be lost (a flow that likes without choosing sometimes misses the real goal). */
async function phone(browser, url, { save, easy, slow } = {}) {
  const ctx = await browser.newContext({ ...devices['iPhone 14 Pro'], deviceScaleFactor: process.env.SHOTS ? 2 : 1 });
  const rawEmoji = await emojiGuard(ctx);
  if (save) await ctx.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [SAVE_KEY, save]);
  const goal = { n: 0 };
  if (easy) await easyGoal(ctx, goal);
  const page = await ctx.newPage();
  // every picture takes this long to come (`asked`: the ones asked for so far)
  const asked = [];
  if (slow) await page.route(/\.(webp|avif)(\?|$)/, async (route) => {
    asked.push(route.request().url());
    await new Promise((r) => setTimeout(r, slow));
    await route.continue().catch(() => {});
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  if (easy && !goal.n) throw new Error('easy: no target.base found in the app\'s code (see GOAL in e2e/lib.js)');
  const has = async (id) => (await page.locator(sel(id)).count()) > 0;
  const waitFor = (id, timeout = 8000) => page.locator(sel(id)).first().waitFor({ state: 'attached', timeout });
  const gone = (id, timeout = 8000) => page.locator(sel(id)).first().waitFor({ state: 'detached', timeout });
  const tap = async (id, timeout) => { await waitFor(id, timeout); await page.locator(sel(id)).first().click(); };
  /** taps through intro animations (stage-skip) until `id` shows and no intro is left */
  const skipTo = async (id, timeout = 15000) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      const intro = await has('stage-skip');
      if (!intro && (await has(id))) return;
      if (intro) await page.locator(sel('stage-skip')).first().click({ timeout: 1000 }).catch(() => {});
      await page.waitForTimeout(150);
    }
    throw new Error(`never reached ${id}`);
  };
  const text = async (id) => (await page.locator(sel(id)).last().innerText()).trim();
  const stored = () => page.evaluate((k) => localStorage.getItem(k), SAVE_KEY);
  return { ctx, page, asked, errors, rawEmoji, has, waitFor, gone, tap, skipTo, text, stored };
}

/** A finger (touch events): down at (x, y), move (paced like a finger), up. `p` from phone(). */
function finger(p) {
  let cdp;
  let at = { x: 0, y: 0 };
  const send = async (type, pts) => {
    cdp = cdp ?? (await p.ctx.newCDPSession(p.page));
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  };
  return {
    down: async (x, y) => { at = { x, y }; await send('touchStart', [at]); },
    move: async (x, y, steps = 10) => {
      const from = at;
      for (let k = 1; k <= steps; k++) { at = { x: from.x + ((x - from.x) * k) / steps, y: from.y + ((y - from.y) * k) / steps }; await send('touchMove', [at]); await p.page.waitForTimeout(16); }
    },
    up: () => send('touchEnd', []),
  };
}
/** Drag (a finger) from an element to a point; `hold`: ms to hold before moving (shop tiles pick up after a hold).
 *  `before(up)`: called while still holding over the target (screenshots, checks); then the finger lifts. */
async function dragTo(p, testId, to, { hold = 0, before } = {}) {
  const f = finger(p);
  const a = await centreOf(p, testId);
  await f.down(a.x, a.y);
  if (hold) await p.page.waitForTimeout(hold);
  await f.move(to.x, to.y, 12);
  await p.page.waitForTimeout(150);
  if (before) await before();
  await f.up();
  await p.page.waitForTimeout(300);
}
/** the centre of an element */
async function centreOf(p, testId) {
  const b = await p.page.locator(sel(testId)).first().boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

/** Runs flows: each is { name, run(t), skip? } where t = { browser, url, save, saves (by name), check }. Returns true if all passed. */
async function runFlows(flows, { webDir, savePath, saves = {}, port = Number(process.env.E2E_PORT || 8790) }) {
  const server = serve(webDir, port);
  const browser = await chromium.launch();
  const save = savePath ? fs.readFileSync(savePath, 'utf8').trim() : undefined;
  let ok = true;
  for (const f of flows) {
    // a flow for something hidden for now (its menu button): `skip` says why
    if (f.skip) { console.log(`- ${f.name} (skipped: ${f.skip})`); continue; }
    const t0 = Date.now();
    console.log(`▶ ${f.name}`);
    const check = (name, pass) => { console.log(`  ${pass ? '✔' : '✘'} ${name}`); if (!pass) ok = false; };
    // a known bug: expected to fail (⚠); once it passes, it fails the run so it gets promoted to a plain check
    check.known = (name, pass) => { console.log(`  ${pass ? '✘ FIXED, make it a plain check:' : '⚠ known bug:'} ${name}`); if (pass) ok = false; };
    try {
      // a flow that hangs fails instead of blocking the run
      await Promise.race([
        f.run({ browser, url: `http://localhost:${port}/`, save, saves, check }),
        new Promise((_, rej) => setTimeout(() => rej(new Error(`timed out after ${FLOW_TIMEOUT / 1000}s`)), FLOW_TIMEOUT)),
      ]);
    } catch (e) {
      ok = false;
      console.log(`  ✘ crashed: ${e.message.split('\n').filter((l) => l.trim()).slice(0, 3).join(' · ')}`);
    }
    console.log(`  (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  }
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]);
  server.close();
  return ok;
}

/** the checks every flow ends with */
function cleanEnd(p, check) {
  check('no page errors', p.errors.length === 0);
  if (p.errors.length) console.log('   ', p.errors.slice(0, 5));
  check('no raw 🧠 emoji in the UI', p.rawEmoji.size === 0);
  if (p.rawEmoji.size) console.log('   ', [...p.rawEmoji]);
}

module.exports = { serve, sel, phone, runFlows, cleanEnd, finger, centreOf, dragTo, SAVE_KEY };
