/** Builds reports/sim/dashboard.html from reports/sim/report.json (template: scripts/sim-dashboard.html). */
import fs from 'fs';
import path from 'path';
const dir = process.argv[2] ?? 'reports/sim';
const report = fs.readFileSync(path.join(dir, 'report.json'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, 'sim-dashboard.html'), 'utf8').replace('/*__DATA__*/null', () => JSON.stringify(JSON.parse(report)).replace(/</g, '\\u003c'));
fs.writeFileSync(path.join(dir, 'dashboard.html'), html);
console.log(`dashboard → ${path.join(dir, 'dashboard.html')} (${Math.round(html.length / 1024)} KB)`);
