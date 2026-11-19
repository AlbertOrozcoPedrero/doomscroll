// End-to-end smoke tests on the web build. Cross-platform (Windows / macOS / Linux).
// First time: npx playwright install chromium
const { execSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.join(__dirname, '..');
const webDir = process.env.WEB_DIR || path.join(os.tmpdir(), 'doomscroll-web');
const savePath = path.join(os.tmpdir(), 'doomscroll-e2e-save.json');
const env = { ...process.env, WEB_DIR: webDir, E2E_SAVE: savePath };
const run = (cmd) => execSync(cmd, { cwd: root, env, stdio: ['ignore', 'pipe', 'inherit'] }).toString();

console.log('building the web version…');
run(`npx expo export -p web --output-dir "${webDir}"`);
fs.writeFileSync(savePath, run('npx tsx e2e/make-save.ts'));

let failed = false;
for (const f of fs.readdirSync(__dirname).filter((x) => x.endsWith('.smoke.js')).sort()) {
  console.log(`▶ ${f}`);
  try {
    execSync(`node "${path.join(__dirname, f)}"`, { cwd: root, env, stdio: 'inherit' });
  } catch {
    failed = true;
  }
}
process.exit(failed ? 1 : 0);
