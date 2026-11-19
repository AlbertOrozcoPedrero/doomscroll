const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root=process.env.WEB_DIR || '/tmp/export-web';
const server = http.createServer((req, res) => { let p = path.join(root, req.url.split('?')[0]); if (!fs.existsSync(p)||fs.statSync(p).isDirectory()) p = path.join(root,'index.html'); res.writeHead(200,{'Content-Type': p.endsWith('.js')?'application/javascript':'text/html'}); fs.createReadStream(p).pipe(res);}).listen(8792);
let failed=false; const check=(name, ok)=>{ console.log((ok?'  ✔ ':'  ✘ ')+name); if(!ok) failed=true; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({...devices['iPhone 14 Pro'], deviceScaleFactor:1});
 const SAVE=fs.readFileSync('/tmp/e2e-save.json','utf8').trim(); await ctx.addInitScript((v)=>{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('doomscroll/save/v3', v); sessionStorage.setItem('seeded','1'); } }, SAVE);
 const page=await ctx.newPage();
 await page.goto('http://localhost:8792/'); await page.waitForTimeout(1500);
 await page.locator('[data-testid="menu-continue"]').click(); await page.waitForTimeout(1200);
 await page.locator('[data-testid^="pack-pack-"]').first().click(); await page.waitForTimeout(1500);
 await page.reload(); await page.waitForTimeout(1500);
 await page.locator('[data-testid="menu-continue"]').click(); await page.waitForTimeout(2500);
 check('an open pack survives a reload', (await page.locator('[data-testid="pack-modal"]').count())>0);
 if (failed) process.exit(1);
 await b.close(); server.close();
})();
