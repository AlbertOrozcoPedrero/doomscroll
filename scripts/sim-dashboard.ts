/**
 * Builds reports/sim/dashboard.html (template: scripts/sim-dashboard.html) from every recorded run in
 * reports/sim/history: each run's report, what changed since the run before (balance values and card /
 * boss texts), and the latest catalog (what every card does, for the info buttons).
 * Without any history it falls back to reports/sim/report.json alone.
 */
import fs from 'fs';
import path from 'path';
import { diffSnapshots } from '../src/game/sim/snapshot';

const dir = process.argv[2] ?? 'reports/sim';
const hdir = path.join(dir, 'history');
const files = fs.existsSync(hdir) ? fs.readdirSync(hdir).filter((f) => /^run-\d+\.json$/.test(f)).sort() : [];
type Run = { id: number; generated: string; commit: string; note: string; snapshot: { balance: Record<string, unknown>; catalog: { id: string }[] }; report: unknown };
const runs: Run[] = files.map((f) => JSON.parse(fs.readFileSync(path.join(hdir, f), 'utf8')));
const data = runs.length
  ? {
      runs: runs.map((r, i) => ({ id: r.id, generated: r.generated, commit: r.commit, note: r.note, changes: i ? diffSnapshots(runs[i - 1].snapshot as never, r.snapshot as never) : [], report: r.report })),
      catalog: runs[runs.length - 1].snapshot.catalog,
    }
  : { runs: [{ id: 1, generated: '', commit: '', note: '', changes: [], report: JSON.parse(fs.readFileSync(path.join(dir, 'report.json'), 'utf8')) }], catalog: [] };
const html = fs.readFileSync(path.join(__dirname, 'sim-dashboard.html'), 'utf8').replace('/*__DATA__*/null', () => JSON.stringify(data).replace(/</g, '\\u003c'));
fs.writeFileSync(path.join(dir, 'dashboard.html'), html);
console.log(`dashboard → ${path.join(dir, 'dashboard.html')} (${data.runs.length} runs, ${Math.round(html.length / 1024)} KB)`);
