const { chromium, devices } = require('playwright');
const { emojiGuard } = require('./emojiGuard');
const http = require('http'), fs = require('fs'), path = require('path');
const root=process.env.WEB_DIR || '/tmp/export-web';
const server = http.createServer((req, res) => { let p = path.join(root, req.url.split('?')[0]); if (!fs.existsSync(p)||fs.statSync(p).isDirectory()) p = path.join(root,'index.html'); res.writeHead(200,{'Content-Type': p.endsWith('.js')?'application/javascript':'text/html'}); fs.createReadStream(p).pipe(res);}).listen(8791);
const log=(...a)=>console.log(...a);
let failed=false; const check=(name, ok)=>{ console.log((ok?'  ✔ ':'  ✘ ')+name); if(!ok) failed=true; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({...devices['iPhone 14 Pro'], deviceScaleFactor:1}); const rawEmoji = await emojiGuard(ctx);
 const SAVE=fs.readFileSync(process.env.E2E_SAVE,'utf8').trim(); await ctx.addInitScript((v)=>{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('doomscroll/save/v3', v); sessionStorage.setItem('seeded','1'); } }, SAVE);
 const page=await ctx.newPage(); const errors=[]; page.on('pageerror', e=>errors.push(e.message));
 await page.goto('http://localhost:8791/'); await page.waitForTimeout(1500);
 await page.locator('[data-testid="menu-continue"]').click(); await page.waitForTimeout(1200);
 const offer = page.locator('[data-testid^="offer-offer"]').first(); 
 await page.locator('[data-testid^="pack-pack-"]').first().click(); await page.waitForTimeout(600); await page.locator('[data-testid^="buy-pack-"]').first().click(); await page.waitForTimeout(3500);
 const r=page.locator('[data-testid="pack-reveal"]'); if (await r.count()) await r.click(); await page.waitForTimeout(1500);
 const picks=page.locator('[data-testid^="pick-"]'); const n=await picks.count(); log('pack cards', n);
 // keep picking the focused card until the pack closes (Viral packs keep 2)
 for (let round=0; round<3 && (await page.locator('[data-testid="pack-modal"]').count()); round++) {
   const m=await picks.count();
   for (let i=0;i<m;i++){ const bb=await picks.nth(i).boundingBox(); if(bb&&bb.x>20&&bb.x<300){ await page.mouse.click(bb.x+bb.width/2, bb.y+bb.height/2); break; } }
   await page.waitForTimeout(1200);
 } check('pack closes after the last pick', (await page.locator('[data-testid="pack-modal"]').count())===0);
 // reload: open pack would persist (it closed, so none)
 await page.locator('[data-testid="start-night"]').click(); await page.waitForTimeout(1000);
 check('continue → week screen', (await page.locator('[data-testid="play-night"]').count())>0);
 await page.locator('[data-testid="play-night"]').click(); await page.waitForTimeout(1000);
 for (let k=0;k<4;k++){ const s=page.locator('[data-testid="stage-skip"]'); if (await s.count()) await s.first().click().catch(()=>{}); await page.waitForTimeout(900);} await page.waitForTimeout(1500);
 const t0=await page.locator('[data-testid="post-type"]').last().innerText().catch(()=> '');
 for (let i=0;i<3;i++){ await page.keyboard.press('ArrowDown'); await page.waitForTimeout(500); }
 check('night 2: swiping works', t0 !== await page.locator('[data-testid="post-type"]').last().innerText().catch(()=> ''));
 // scroll until the target is met (then go to sleep) or the night ends by itself
 const endNight = async () => {
   for (let i = 0; i < 120; i++) {
     if (await page.locator('[data-testid="wake-button"], [data-testid="game-over"], [data-testid="give-up"]').count()) return;
     const sl = page.locator('[data-testid="go-to-sleep"]');
     if ((await sl.count()) && (await sl.getAttribute('aria-disabled')) !== 'true') {
       await sl.click(); await page.waitForTimeout(500);
       await page.locator('[data-testid="confirm-ok"]').click(); await page.waitForTimeout(500);
       return;
     }
     await page.keyboard.press('ArrowDown'); await page.waitForTimeout(250);
   }
 };
 // go to sleep (once the target is met) → Wake up
 await endNight();
 const gu=page.locator('[data-testid="give-up"]'); if (await gu.count()) await gu.click();
 await page.waitForSelector('[data-testid="wake-button"], [data-testid="game-over"]', {timeout: 15000});
 if (await page.locator('[data-testid="wake-button"]').count()) { await page.locator('[data-testid="wake-button"]').click(); await page.waitForTimeout(1600); }
 const morning = await page.locator('[data-testid="morning-intro"]').count();
 const ended = await page.locator('[data-testid="game-over"]').count();
 log(morning ? 'morning animation' : ended ? 'run ended (summary)' : 'other');
 if (morning) {
   await page.screenshot({path: require('os').tmpdir() + '/smoke_morning.png'});
   await page.locator('[data-testid="stage-skip"]').click(); await page.waitForTimeout(700);
   check('morning: tap skips into the shop', (await page.locator('[data-testid="stage-skip"]').count()) === 0 && (await page.locator('[data-testid="start-night"]').count()) > 0);
 } else check('wake up → morning animation or summary', ended > 0);
 check('no page errors', errors.length===0);
 if (failed) process.exit(1);
 check('no raw 🧠 emoji in the UI', rawEmoji.size === 0); if (rawEmoji.size) console.log([...rawEmoji]);
 await b.close(); server.close();
})().catch(e=>{ console.log('FAIL', e.message); process.exit(1); });
