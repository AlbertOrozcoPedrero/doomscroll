// Main menu → Play a minigame → Like Rush: posts fly up, taps register, the clock ends the game.
const { chromium, devices } = require('playwright');
const { emojiGuard } = require('./emojiGuard');
const http = require('http'), fs = require('fs'), path = require('path');
const root = process.env.WEB_DIR || '/tmp/export-web';
const server = http.createServer((req, res) => { let p = path.join(root, req.url.split('?')[0]); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html'); res.writeHead(200, { 'Content-Type': p.endsWith('.js') ? 'application/javascript' : 'text/html' }); fs.createReadStream(p).pipe(res); }).listen(8793);
let failed = false; const check = (name, ok) => { console.log((ok ? '  ✔ ' : '  ✘ ') + name); if (!ok) failed = true; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 14 Pro'], deviceScaleFactor: 1 }); const rawEmoji = await emojiGuard(ctx);
  const SAVE = fs.readFileSync(process.env.E2E_SAVE, 'utf8').trim(); await ctx.addInitScript((v) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('doomscroll/save/v3', v); sessionStorage.setItem('seeded', '1'); } }, SAVE);
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://localhost:8793/'); await page.waitForTimeout(1500);
  await page.locator('[data-testid="menu-minigames"]').click(); await page.waitForTimeout(700);
  await page.locator('[data-testid="minigame-likeRush"]').click(); await page.waitForTimeout(1000);
  check('the practice game opens', (await page.locator('[data-testid="game-start"]').count()) > 0);
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'rush-intro.png') });
  await page.locator('[data-testid="game-start"]').click(); await page.waitForTimeout(2500);
  const posts = page.locator('[data-testid^="rush-post-"]');
  check('posts fly up', (await posts.count()) + (await page.locator('[data-testid^="rush-bomb-"]').count()) > 0);
  // the posts move (sample one's position twice)
  const first = page.locator('[data-testid^="rush-post-"], [data-testid^="rush-bomb-"]').first();
  const y1 = (await first.boundingBox())?.y; await page.waitForTimeout(300); const y2 = (await first.boundingBox())?.y;
  check('they rise', y1 !== undefined && y2 !== undefined && y2 < y1);
  // tap where a post is right now (they move, so no waiting for it to be "stable")
  for (let i = 0; i < 3 && (await posts.count()); i++) {
    const bb = await posts.last().boundingBox();
    if (bb && bb.y > 120 && bb.y < 700) { await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); break; }
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(200);
  check('a tap likes a post', (await page.locator('[data-testid="rush-likes"]').innerText()).startsWith('1/') || (await page.locator('[data-testid="rush-likes"]').innerText()).startsWith('2/'));
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'rush-play.png') });
  await page.waitForTimeout(20000);
  check('the clock ends the game', (await page.locator('[data-testid="game-result"]').count()) > 0);
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'rush-result.png') });
  await page.locator('[data-testid="game-done"]').click(); await page.waitForTimeout(600);
  check('Back returns to the menu', (await page.locator('[data-testid="minigame"]').count()) === 0);
  check('no page errors', errors.length === 0); if (errors.length) console.log(errors);
  check('no raw 🧠 emoji in the UI', rawEmoji.size === 0); if (rawEmoji.size) console.log([...rawEmoji]);
  await b.close(); server.close(); process.exit(failed ? 1 : 0);
})();
