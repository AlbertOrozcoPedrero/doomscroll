// End-to-end flows on the web build (Playwright). Cross-platform (Windows / macOS / Linux).
// First time: npx playwright install chromium
//   npm run e2e                 build (if the source changed) + all flows
//   npm run e2e -- shop         only flows whose file name matches
//   E2E_REBUILD=1 npm run e2e   force a fresh web build
//   E2E_PORT=8791 npm run e2e -- shop   another port, to run flows side by side (build first)
// What lives here: things only a real browser shows (gestures, screen wiring, persistence across a reload,
// page errors, raw emoji). Game rules live in jest (npm test / npm run test:slow).
const { execSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { runFlows } = require('./lib');

const root = path.join(__dirname, '..');
const webDir = process.env.WEB_DIR || path.join(os.tmpdir(), 'doomscroll-web');
const savePath = path.join(os.tmpdir(), 'doomscroll-e2e-save.json');
const sh = (cmd) => execSync(cmd, { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] }).toString();

/** newest mtime under these paths */
function newest(paths) {
  let t = 0;
  const walk = (p) => {
    if (!fs.existsSync(p)) return;
    const s = fs.statSync(p);
    if (s.isDirectory()) for (const f of fs.readdirSync(p)) walk(path.join(p, f));
    else t = Math.max(t, s.mtimeMs);
  };
  paths.forEach((p) => walk(path.join(root, p)));
  return t;
}

const built = path.join(webDir, 'index.html');
const stale = !fs.existsSync(built) || newest(['src', 'assets', 'public', 'App.tsx', 'index.ts', 'app.json', 'package.json']) > fs.statSync(built).mtimeMs;
if (process.env.E2E_REBUILD || stale) {
  console.log('building the web version…');
  sh(`npx expo export -p web --output-dir "${webDir}"`);
} else console.log('web build is up to date (E2E_REBUILD=1 to force)');
fs.writeFileSync(savePath, sh('npx tsx e2e/make-save.ts'));
// more saves, by name (a flow reads them as saves[name])
const saves = {};
for (const v of ['shop', 'object-pack', 'feed-pack', 'hands']) saves[v] = sh(`npx tsx e2e/make-save.ts ${v}`).trim();

const only = process.argv[2];
const flows = fs
  .readdirSync(path.join(__dirname, 'flows'))
  .filter((f) => f.endsWith('.js') && (!only || f.includes(only)))
  .sort()
  .map((f) => require(path.join(__dirname, 'flows', f)))
  .filter((f) => !f.off || console.log(`– not run: ${f.name} (${f.off})`));

const t0 = Date.now();
runFlows(flows, { webDir, savePath, saves }).then((ok) => {
  console.log(`${ok ? 'all flows passed' : 'FAILED'} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  process.exit(ok ? 0 : 1);
});
