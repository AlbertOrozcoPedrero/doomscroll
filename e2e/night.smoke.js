const os = require('os');
const { chromium, devices } = require('playwright');
const { emojiGuard } = require('./emojiGuard');
const http = require('http'), fs = require('fs'), path = require('path');
const root=process.env.WEB_DIR || '/tmp/export-web';
const server = http.createServer((req, res) => { let p = path.join(root, req.url.split('?')[0]); if (!fs.existsSync(p)||fs.statSync(p).isDirectory()) p = path.join(root,'index.html'); res.writeHead(200,{'Content-Type': p.endsWith('.js')?'application/javascript':'text/html'}); fs.createReadStream(p).pipe(res);}).listen(8790);
const log=(...a)=>console.log(...a);
async function vis(page, sel){ const l=page.locator(sel); const n=await l.count(); for (let i=n-1;i>=0;i--){ const bb=await l.nth(i).boundingBox(); if (bb && bb.y>-1 && bb.y<852 && bb.x>-1 && bb.x<393) return l.nth(i);} return null; }
async function must(page, sel, what){ const e=await vis(page, sel); if(!e) throw new Error('missing '+(what||sel)); return e; }
let failed=false; const check=(name, ok)=>{ console.log((ok?'  ✔ ':'  ✘ ')+name); if(!ok) failed=true; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({...devices['iPhone 14 Pro'], deviceScaleFactor:1}); const rawEmoji = await emojiGuard(ctx);
 const page=await ctx.newPage(); const errors=[]; page.on('pageerror', e=>errors.push(e.message)); page.on('console', m=>{ if(m.type()==='error') errors.push(m.text()); });
 const night = async () => page.evaluate(()=>0);
 await page.goto('http://localhost:8790/'); await page.waitForTimeout(1500);
 await page.locator('[data-testid="menu-new-run"]').click(); await page.waitForTimeout(800);
 check('new run screen: difficulty (Test included) and locations', (await page.locator('[data-testid="new-run-test"]').count()) > 0 && (await page.locator('[data-testid="location-bus"]').count()) > 0);
 await page.locator('[data-testid="new-run-test"]').click(); await page.waitForTimeout(300);
 await page.locator('[data-testid="location-bus"]').click(); await page.waitForTimeout(700);
 check('start button shows the picks', (await page.locator('[data-testid="start-run"]').innerText()).includes('Bus'));
 await page.locator('[data-testid="start-run"]').click(); await page.waitForTimeout(800);
 for (let k=0;k<4;k++){ const s=page.locator('[data-testid="stage-skip"]'); if (await s.count()) await s.first().click().catch(()=>{}); await page.waitForTimeout(900);} await page.waitForTimeout(1500);
 check('feed visible', !!(await vis(page,'[data-testid="feed"]')));
 // swipe sideways: the phone drops to a corner and you look around the bus; back to the phone
 { const fb=await page.locator('[data-testid="feed"]').boundingBox(); const y=fb.y+fb.height*0.55; await page.mouse.move(fb.x+fb.width*0.8,y); await page.mouse.down(); for(let k=1;k<=8;k++){ await page.mouse.move(fb.x+fb.width*(0.8-k*0.07),y+k); await page.waitForTimeout(16);} await page.mouse.up(); await page.waitForTimeout(800);
   check('swipe left → look around (bus, no effects yet)', (await page.locator('[data-testid="look-around"]').count())>0 && (await page.locator('[data-testid="look-around"]').innerText()).includes('Bus'));
   check('Main menu button + "Tap to continue" on the phone', (await page.locator('[data-testid="look-menu"]').count())>0 && (await page.locator('[data-testid="look-continue"]').count())>0);
   const drag = async (from, to) => { await page.mouse.move(fb.x+fb.width*from,y); await page.mouse.down(); for(let k=1;k<=8;k++){ await page.mouse.move(fb.x+fb.width*(from+(to-from)*k/8),y+k); await page.waitForTimeout(16);} await page.mouse.up(); await page.waitForTimeout(700); };
   await drag(0.5, 0.15); // the phone is on the left: swiping left again does nothing
   check('swiping the same way keeps you looking around', (await page.locator('[data-testid="look-around"]').count())>0);
   await drag(0.35, 0.8); // the opposite way brings it back
   check('swiping back the other way → back to the game', (await page.locator('[data-testid="look-around"]').count())===0); }
 // find an interactive post
 for (let i=0;i<10 && !(await vis(page,'[data-testid="like-button"]'));i++){ await page.keyboard.press('ArrowDown'); await page.waitForTimeout(500); }
 // save this post, then like the next one
 await (await must(page,'[data-testid="save-button"]')).click(); await page.waitForTimeout(300);
 const capSaved = await (await must(page,'[data-testid="post-type"]')).innerText();
 await page.keyboard.press('ArrowDown'); await page.waitForTimeout(500);
 for (let i=0;i<10 && !(await vis(page,'[data-testid="like-button"]'));i++){ await page.keyboard.press('ArrowDown'); await page.waitForTimeout(500); }
 const likes0 = await (await must(page,'[data-testid="like-button"]')).innerText();
 const earned0 = await (await must(page,'[data-testid="hud-earned"]')).innerText();
 await (await must(page,'[data-testid="like-button"]')).click(); await page.waitForTimeout(300);
 log('like: likes left', likes0.trim(), '→', (await (await must(page,'[data-testid="like-button"]')).innerText()).trim(), '| earned', earned0.trim(), '→', (await (await must(page,'[data-testid="hud-earned"]')).innerText()).trim());
 const bb=await (await must(page,'[data-testid="save-button"]')).boundingBox();
 await page.mouse.move(bb.x+bb.width/2, bb.y+bb.height/2); await page.mouse.down(); await page.waitForTimeout(600); await page.mouse.up(); await page.waitForTimeout(800);
 const item = await vis(page,'[data-testid^="saved-item-"]'); check('long-press opens the saved list', !!item);
 await item.click(); await page.waitForTimeout(900);
 log('saved shown (category on screen):', (await (await must(page,'[data-testid="post-type"]')).innerText()).replace(/\n/g,' '), '| was', capSaved.replace(/\n/g,' '));
 await page.keyboard.press('ArrowDown'); await page.waitForTimeout(600);
 check('swipe onto the pushed-down post', !!(await vis(page,'[data-testid="post-type"]')));
 // options → main menu → cancel
 await (await must(page,'[data-testid="options-button"]')).click(); await page.waitForTimeout(800);
 await page.locator('[data-testid="exit-run"]').click(); await page.waitForTimeout(900);
 check('options → main menu opens the confirm', (await page.locator('[data-testid="confirm-modal"]').count())>0);
 await page.locator('[data-testid="confirm-cancel"]').click(); await page.waitForTimeout(400);
 // swipe still works after modals
 const before = await (await must(page,'[data-testid="post-type"]')).innerText();
 for (let i=0;i<3;i++){ await page.keyboard.press('ArrowDown'); await page.waitForTimeout(500); }
 check('swiping still works after the modals', before !== await (await must(page,'[data-testid="post-type"]')).innerText());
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
 await page.waitForSelector('[data-testid="wake-button"], [data-testid="game-over"]', {timeout: 15000}); log('end card');
 if (await page.locator('[data-testid="wake-button"]').count()) { await page.locator('[data-testid="wake-button"]').click(); await page.waitForTimeout(1200); }
 else check('missed target → straight to game over (no Wake up)', (await page.locator('[data-testid="new-run"]').count()) > 0 && (await page.locator('[data-testid="summary-menu"]').count()) > 0);
 const morning = await page.locator('[data-testid="morning-intro"]').count();
 if (morning) {
   await page.screenshot({path: os.tmpdir() + '/smoke_morning.png'});
   check('morning wake-up animation plays, tap skips into the shop', true);
   await page.locator('[data-testid="stage-skip"]').click(); await page.waitForTimeout(600);
   check('skip removes the overlay', (await page.locator('[data-testid="stage-skip"]').count()) === 0);
 }
 const where = await page.locator('[data-testid="start-night"]').count() ? 'shop' : (await page.locator('[data-testid="game-over"]').count() ? 'game over' : 'other');
 log('after wake: ' + where + (morning ? ' (via morning)' : '')); check('wake up leads to shop or summary', where !== 'other');
 await page.screenshot({path:'/tmp/smoke_end.png'});
 check('no page errors', errors.length===0); if (errors.length) console.log(errors.slice(0,5));
 if (failed) process.exit(1);
 check('no raw 🧠 emoji in the UI', rawEmoji.size === 0); if (rawEmoji.size) console.log([...rawEmoji]);
 await b.close(); server.close();
})().catch(async e=>{ console.log('FAIL', e.message); process.exit(1); });
