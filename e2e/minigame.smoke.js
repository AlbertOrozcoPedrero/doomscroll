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
  check('the minigames screen shows the game behind', (await page.locator('[data-testid="preview-likeRush"]').count()) > 0);
  await page.locator('[data-testid="minigame-likeRush"]').click(); await page.waitForTimeout(300);
  await page.locator('[data-testid="play-minigame"]').click(); await page.waitForTimeout(1000);
  check('the practice game opens', (await page.locator('[data-testid="game-start"]').count()) > 0);
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'rush-intro.png') });
  await page.locator('[data-testid="game-start"]').click(); await page.waitForTimeout(1000);
  const posts = page.locator('[data-testid^="rush-post-"]');
  check('posts fly up', (await posts.count()) + (await page.locator('[data-testid^="rush-bomb-"]').count()) > 0);
  // the posts move (sample one's position twice)
  const first = page.locator('[data-testid^="rush-post-"], [data-testid^="rush-bomb-"]').first();
  const y1 = (await first.boundingBox())?.y; await page.waitForTimeout(150); const y2 = (await first.boundingBox())?.y;
  check('they rise', y1 !== undefined && y2 !== undefined && y2 < y1);
  // tap where a post is right now (they move, so no waiting for it to be "stable")
  // (the round may already be lost by a post getting away: then start a new one with Play again)
  let liked = false;
  for (let i = 0; i < 12 && !liked; i++) {
    if (await page.locator('[data-testid="game-again"]').count()) { await page.locator('[data-testid="game-again"]').click(); await page.waitForTimeout(700); }
    const bb = (await posts.count()) ? await posts.last().boundingBox().catch(() => null) : null;
    if (bb && bb.y > 120 && bb.y < 700) {
      await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height * 0.4);
      await page.waitForTimeout(120);
      liked = await page.locator('[data-testid="rush-likes"]').innerText().then((t) => !t.startsWith('0/')).catch(() => false);
    } else await page.waitForTimeout(150);
  }
  check('a tap likes a post', liked);
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'rush-play.png') });
  await page.waitForTimeout(8000);
  check('a post that gets away ends the game', (await page.locator('[data-testid="game-result"]').count()) > 0);
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'rush-result.png') });
  await page.locator('[data-testid="game-done"]').click(); await page.waitForTimeout(600);
  check('Back returns to the minigames screen', (await page.locator('[data-testid="minigame"]').count()) === 0 && (await page.locator('[data-testid="minigames-screen"]').count()) > 0);
  await page.locator('[data-testid="minigames-back"]').click(); await page.waitForTimeout(500);

  // Feed Ninja: balls get thrown up; a swipe through one slices it
  await page.locator('[data-testid="menu-minigames"]').click(); await page.waitForTimeout(700);
  await page.locator('[data-testid="minigame-feedNinja"]').click(); await page.waitForTimeout(900);
  check('switching game swaps the frame behind', (await page.locator('[data-testid="preview-feedNinja"]').count()) > 0);
  await page.locator('[data-testid="play-minigame"]').click(); await page.waitForTimeout(1000);
  await page.locator('[data-testid="game-start"]').click(); await page.waitForTimeout(1300);
  const balls = page.locator('[data-testid^="ninja-ball-"]');
  check('balls fly', (await balls.count()) > 0);
  let sliced = false;
  for (let i = 0; i < 40 && !sliced; i++) {
    const bb = await balls.first().boundingBox().catch(() => null);
    if (bb && bb.y > 80 && bb.y < 700) {
      const cy = bb.y + bb.height / 2;
      await page.mouse.move(bb.x - 40, cy); await page.mouse.down();
      await page.mouse.move(bb.x + bb.width / 2, cy, { steps: 2 }); await page.mouse.move(bb.x + bb.width + 40, cy, { steps: 2 });
      if (process.env.SHOTS && i < 40) await page.screenshot({ path: path.join(process.env.SHOTS, 'ninja-slice.png') });
      await page.mouse.up();
      sliced = !(await page.locator('[data-testid="ninja-sliced"]').innerText()).startsWith('0/');
    } else await page.waitForTimeout(80);
  }
  check('a swipe slices a ball', sliced);
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'ninja-play.png') });
  await page.waitForTimeout(6000);
  check('a dropped ball ends the game', (await page.locator('[data-testid="game-result"]').count()) > 0);
  await page.locator('[data-testid="game-done"]').click(); await page.waitForTimeout(600);

  // Doom Crossing: the like hops with the arrow keys and taps
  await page.locator('[data-testid="minigame-frogHop"]').click(); await page.waitForTimeout(900);
  await page.locator('[data-testid="play-minigame"]').click(); await page.waitForTimeout(1000);
  await page.locator('[data-testid="game-start"]').click(); await page.waitForTimeout(500);
  const pos = async () => (await page.locator('[data-testid="frog"]').boundingBox()).x;
  const x0 = await pos(); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(250);
  check('arrow keys hop', (await pos()) > x0);
  check('cars show bad-post icons', (await page.locator('[data-testid^="frog-car-"] svg').count()) > 0);
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'frog-play.png') });
  await page.waitForTimeout(8000); // standing on the start row is safe: nothing ends it
  check('waiting on the start row is safe', (await page.locator('[data-testid="game-result"]').count()) === 0);
  for (let i = 0; i < 4; i++) { await page.keyboard.press('ArrowUp'); await page.waitForTimeout(120); }
  for (let i = 0; i < 40 && !(await page.locator('[data-testid="game-result"]').count()); i++) await page.waitForTimeout(300);
  check('walking into traffic ends it', (await page.locator('[data-testid="game-result"]').count()) > 0);
  check('no page errors', errors.length === 0); if (errors.length) console.log(errors);
  check('no raw 🧠 emoji in the UI', rawEmoji.size === 0); if (rawEmoji.size) console.log([...rawEmoji]);
  await b.close(); server.close(); process.exit(failed ? 1 : 0);
})();
