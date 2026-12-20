/**
 * Balance simulation lab (CLI).
 *
 *   npx tsx scripts/sim-lab.ts --exp=bots --seeds=40      one experiment → reports/sim/bots.json
 *   npx tsx scripts/sim-lab.ts --exp=all --seeds=12       everything (slow: run experiments in parallel instead)
 *   npx tsx scripts/sim-lab.ts --merge                    reports/sim/*.json → report.json + CSVs
 *   npx tsx scripts/sim-lab.ts --merge --record --note="…" also adds the run to reports/sim/history (with a balance snapshot),
 *        as run-<n>-<date>_<time>.json (the note can come from SIM_NOTE too: SIM_NOTE="…" npm run sim:lab)
 *        (--snapshot=file.json: use that snapshot instead of the current code's, e.g. for an old baseline)
 *
 * Experiments: bots (every bot, Normal / Bed) · matrix (difficulty × location, random + careful + planner)
 *              lift (planner with each component switched off) · sens (minigame / event win rates)
 */
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { DIFFICULTIES as DIFF_DEFS, getBalance } from '../src/game/balance';
import { BOTS, SMART_RULES } from '../src/game/sim/bots';
import { COMPONENT_LABEL, DEFAULT_PARAMS } from '../src/game/sim/core';
import { DIFFICULTIES, expBots, expLift, expMatrix, expSensitivity, LOCATION_IDS, seedsFrom } from '../src/game/sim/lab';
import { LOCATION_MAP } from '../src/game/locations';
import { eventsFor } from '../src/game/locationEvents';
import { totalNights } from '../src/game/run';
import { balanceSnapshot, catalog } from '../src/game/sim/snapshot';
import { describeChoice } from '../src/game/shop';
import { newSave } from '../src/game/economy';

const arg = (k: string, d?: string) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : process.argv.includes(`--${k}`) ? 'true' : d; };
const OUT = arg('out', 'reports/sim')!;
fs.mkdirSync(OUT, { recursive: true });
const N = Number(arg('seeds', '24'));
const exp = arg('exp');
const t0 = Date.now();
const save = (name: string, data: unknown) => {
  fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify({ seeds: N, ms: Date.now() - t0, data }));
  console.log(`${name}: ${((Date.now() - t0) / 1000).toFixed(1)}s → ${path.join(OUT, name + '.json')}`);
};

const run = (name: string) => {
  const seeds = seedsFrom(1000, N);
  if (name === 'bots') save('bots', expBots(seeds));
  if (name === 'matrix') save('matrix', expMatrix(seedsFrom(5000, N), ['random', 'careful', 'planner']));
  if (name === 'lift') save('lift', expLift(seedsFrom(9000, N), 'planner'));
  if (name === 'sens') save('sens', expSensitivity(seedsFrom(13000, N), 'planner', LOCATION_IDS.filter((l) => eventsFor(l).length)));
};
if (exp) (exp === 'all' ? ['bots', 'matrix', 'lift', 'sens'] : exp.split(',')).forEach(run);

// ---------- merge ----------
if (arg('merge')) {
  // a part left over from an older lab run (more than an hour before the newest part) is left out
  const partPath = (n: string) => path.join(OUT, `${n}.json`);
  const newest = Math.max(0, ...['bots', 'matrix', 'lift', 'sens'].filter((n) => fs.existsSync(partPath(n))).map((n) => fs.statSync(partPath(n)).mtimeMs));
  const read = (n: string) => {
    const p = partPath(n);
    if (!fs.existsSync(p)) return null;
    if (fs.statSync(p).mtimeMs < newest - 3600_000) {
      console.log(`${n}: left out (from an older lab run)`);
      return null;
    }
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  };
  const parts = { bots: read('bots'), matrix: read('matrix'), lift: read('lift'), sens: read('sens') };
  // a readable name for a card key (kind:key), without levels / tokens
  const cardTitle = (k: string) => {
    const [kind, ...rest] = k.split(':');
    try {
      const c = describeChoice(kind as any, rest.join(':'), newSave(1));
      return c.title.replace(/\s*·\s*Lvl.*$/, '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim() || rest.join(':');
    } catch {
      return rest.join(':');
    }
  };
  let commit = '';
  try {
    commit = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {}
  const report = {
    generated: new Date().toISOString(),
    commit,
    nights: totalNights({ difficulty: 'normal' }),
    params: DEFAULT_PARAMS,
    seeds: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, v?.seeds ?? 0])),
    labels: {
      difficulties: Object.fromEntries(DIFFICULTIES.map((d) => [d, DIFF_DEFS[d].label])),
      locations: Object.fromEntries(LOCATION_IDS.map((l) => [l, LOCATION_MAP[l].name ?? l])),
      // (0 everywhere while events are switched off)
      locationEvents: Object.fromEntries(LOCATION_IDS.map((l) => [l, getBalance('normal').locationEvents.chance > 0 ? eventsFor(l).length : 0])),
      bots: Object.fromEntries(BOTS.map((b) => [b.id, b.label])),
      botAbout: Object.fromEntries(BOTS.map((b) => [b.id, b.about ?? ''])),
      botRules: SMART_RULES,
      components: COMPONENT_LABEL,
    },
    bots: parts.bots?.data ? { ...parts.bots.data, picks: parts.bots.data.picks.map((p: any) => ({ ...p, title: cardTitle(p.key) })) } : null,
    matrix: parts.matrix?.data ?? null,
    lift: parts.lift?.data ?? null,
    sens: parts.sens?.data ?? null,
  };
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
  // CSVs
  const csv = (name: string, rows: Record<string, unknown>[]) => {
    if (!rows?.length) return;
    const cols = Object.keys(rows[0]);
    const cell = (v: unknown) => (Array.isArray(v) ? v.join('–') : String(v ?? ''));
    fs.writeFileSync(path.join(OUT, `${name}.csv`), [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n'));
  };
  if (report.bots) {
    csv('bots', report.bots.bots.map((b: any) => ({ bot: b.id, runs: b.summary.n, winRate: b.summary.winRate, winCI: b.summary.winCI, survivedMean: b.summary.survivedMean, skipRate: b.summary.skipRate, levels: b.summary.final.levels })));
    csv('picks', report.bots.picks);
    csv('curves_bots', report.bots.bots.flatMap((b: any) => b.summary.curve.map((c: any) => ({ bot: b.id, ...c }))));
  }
  if (report.matrix) {
    csv('matrix', report.matrix.cells);
    csv('curves_difficulty', report.matrix.curves.flatMap((c: any) => c.curve.map((p: any) => ({ difficulty: c.difficulty, bot: c.bot, ...p }))));
  }
  if (report.lift) csv('lift', report.lift);
  if (report.sens) csv('sensitivity', report.sens);
  console.log(`report → ${path.join(OUT, 'report.json')} (+ CSVs)`);
  if (arg('record')) {
    const hdir = path.join(OUT, 'history');
    fs.mkdirSync(hdir, { recursive: true });
    const ids = fs.readdirSync(hdir).map((f) => Number(f.match(/^run-(\d+)[^/]*\.json$/)?.[1])).filter((n) => n > 0);
    const id = (ids.length ? Math.max(...ids) : 0) + 1;
    const snapFile = arg('snapshot');
    const snapshot = snapFile ? JSON.parse(fs.readFileSync(snapFile, 'utf8')) : { balance: balanceSnapshot(), catalog: catalog() };
    // local time: run-007-2026-12-20_182306
    const t = new Date(report.generated);
    const p2 = (n: number) => String(n).padStart(2, '0');
    const stamp = `${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())}_${p2(t.getHours())}${p2(t.getMinutes())}${p2(t.getSeconds())}`;
    const file = path.join(hdir, `run-${String(id).padStart(3, '0')}-${stamp}.json`);
    const note = (arg('note', '') === 'true' ? '' : arg('note', '')) || process.env.SIM_NOTE || '';
    fs.writeFileSync(file, JSON.stringify({ id, generated: report.generated, commit, note, snapshot, report }));
    console.log(`recorded run #${id} → ${file}`);
  }
}
