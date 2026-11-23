/**
 * Balance simulation lab (CLI).
 *
 *   npx tsx scripts/sim-lab.ts --exp=bots --seeds=40      one experiment → reports/sim/bots.json
 *   npx tsx scripts/sim-lab.ts --exp=all --seeds=12       everything (slow: run experiments in parallel instead)
 *   npx tsx scripts/sim-lab.ts --merge                    reports/sim/*.json → report.json + CSVs
 *
 * Experiments: bots (every bot, Normal / Bed) · matrix (difficulty × location, greedy + lookahead + random)
 *              lift (lookahead with each component switched off) · sens (minigame / event win rates)
 */
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { DIFFICULTIES as DIFF_DEFS } from '../src/game/balance';
import { BOTS } from '../src/game/sim/bots';
import { COMPONENT_LABEL, DEFAULT_PARAMS } from '../src/game/sim/core';
import { DIFFICULTIES, expBots, expLift, expMatrix, expSensitivity, LOCATION_IDS, seedsFrom } from '../src/game/sim/lab';
import { LOCATION_MAP } from '../src/game/locations';
import { eventsFor } from '../src/game/locationEvents';
import { totalNights } from '../src/game/run';
import { describeChoice } from '../src/game/shop';
import { newSave } from '../src/game/economy';

const arg = (k: string, d?: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? (process.argv.includes(`--${k}`) ? 'true' : d);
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
  if (name === 'matrix') save('matrix', expMatrix(seedsFrom(5000, N), ['random', 'greedy', 'lookahead']));
  if (name === 'lift') save('lift', expLift(seedsFrom(9000, N), 'lookahead'));
  if (name === 'sens') save('sens', expSensitivity(seedsFrom(13000, N), 'lookahead', LOCATION_IDS.filter((l) => eventsFor(l).length)));
};
if (exp) (exp === 'all' ? ['bots', 'matrix', 'lift', 'sens'] : exp.split(',')).forEach(run);

// ---------- merge ----------
if (arg('merge')) {
  const read = (n: string) => {
    const p = path.join(OUT, `${n}.json`);
    return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null;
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
      locationEvents: Object.fromEntries(LOCATION_IDS.map((l) => [l, eventsFor(l).length])),
      bots: Object.fromEntries(BOTS.map((b) => [b.id, b.label])),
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
    csv('bots', report.bots.bots.map((b: any) => ({ bot: b.id, runs: b.summary.n, winRate: b.summary.winRate, winCI: b.summary.winCI, survivedMean: b.summary.survivedMean, skipRate: b.summary.skipRate, levels: b.summary.final.levels, friends: b.summary.final.friends })));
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
}
