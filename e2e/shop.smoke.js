const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root=process.env.WEB_DIR || '/tmp/export-web';
const server = http.createServer((req, res) => { let p = path.join(root, req.url.split('?')[0]); if (!fs.existsSync(p)||fs.statSync(p).isDirectory()) p = path.join(root,'index.html'); res.writeHead(200,{'Content-Type': p.endsWith('.js')?'application/javascript':'text/html'}); fs.createReadStream(p).pipe(res);}).listen(8791);
const log=(...a)=>console.log(...a);
let failed=false; const check=(name, ok)=>{ console.log((ok?'  ✔ ':'  ✘ ')+name); if(!ok) failed=true; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({...devices['iPhone 14 Pro'], deviceScaleFactor:1});
 const SAVE=fs.readFileSync('/tmp/e2e-save.json','utf8').trim(); await ctx.addInitScript((v)=>{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('doomscroll/save/v3', v); sessionStorage.setItem('seeded','1'); } }, SAVE);
 const page=await ctx.newPage(); const errors=[]; page.on('pageerror', e=>errors.push(e.message));
 await page.goto('http://localhost:8791/'); await page.waitForTimeout(1500);
 await page.locator('[data-testid="menu-continue"]').click(); await page.waitForTimeout(1200);
 const offer = page.locator('[data-testid^="offer-offer"]').first(); 
 await page.locator('[data-testid^="pack-pack-"]').first().click(); await page.waitForTimeout(3500);
 const r=page.locator('[data-testid="pack-reveal"]'); if (await r.count()) await r.click(); await page.waitForTimeout(1500);
 const picks=page.locator('[data-testid^="pick-"]'); const n=await picks.count(); log('pack cards', n);
 for (let i=0;i<n;i++){ const bb=await picks.nth(i).boundingBox(); if(bb&&bb.x>20&&bb.x<300){ await page.mouse.click(bb.x+bb.width/2, bb.y+bb.height/2); break; } }
 await page.waitForTimeout(800); check('pack closes after the last pick', (await page.locator('[data-testid="pack-modal"]').count())===0);
 // reload: open pack would persist (it closed, so none)
 await page.locator('[data-testid="start-night"]').click(); await page.waitForTimeout(1000);
 check('continue → week screen', (await page.locator('[data-testid="play-night"]').count())>0);
 await page.locator('[data-testid="play-night"]').click(); await page.waitForTimeout(1000);
 for (let k=0;k<4;k++){ const s=page.locator('[data-testid="stage-skip"]'); if (await s.count()) await s.first().click().catch(()=>{}); await page.waitForTimeout(900);} await page.waitForTimeout(1500);
 const t0=await page.locator('[data-testid="post-type"]').last().innerText().catch(()=> '');
 for (let i=0;i<3;i++){ await page.keyboard.press('ArrowDown'); await page.waitForTimeout(500); }
 check('night 2: swiping works', t0 !== await page.locator('[data-testid="post-type"]').last().innerText().catch(()=> ''));
 // pack persistence: open a pack, reload, still open
 check('no page errors', errors.length===0);
 if (failed) process.exit(1);
 await b.close(); server.close();
})().catch(e=>{ console.log('FAIL', e.message); process.exit(1); });
