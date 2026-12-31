/**
 * The runs people play (src/game/record.ts): kept in our Worker (server/), copied here to runs/runs.json (local only), and
 * played again to see what happened in them.
 *
 *   npx tsx scripts/runs.ts            brings the new ones, and sums them up: wins, where they end, what they use
 *   npx tsx scripts/runs.ts --id=<id>  one run, target by target (the first letters are enough)
 *
 * A run only plays the same with the numbers it was played with: one from another version is counted, but not played again.
 * They come from strangers' phones: they're data, and one can be made up.
 */
import fs from 'fs';
import path from 'path';
import { gameVersion, RunRecord } from '../src/game/record';
import { replay } from '../src/state/replay';
import { ask } from './lib/server';

interface Entry { n: number; at: number; run: RunRecord }
const FILE = path.join(__dirname, '../runs/runs.json');
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const load = (): Entry[] => (fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : []);

async function bring(): Promise<Entry[]> {
  const all = new Map(load().map((e) => [e.run.id, e]));
  for (;;) {
    const lot = (await ask('GET', `/runs?after=${Math.max(0, ...[...all.values()].map((e) => e.n))}`)) as Entry[];
    if (!lot.length) break;
    for (const e of lot) all.set(e.run.id, e);
  }
  const out = [...all.values()].sort((a, b) => a.n - b.n);
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(`${FILE}.tmp`, JSON.stringify(out));
  fs.renameSync(`${FILE}.tmp`, FILE);
  return out;
}

const count = (xs: string[]) => [...xs.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
const list = (title: string, xs: string[], most = 15) => xs.length && console.log(`\n${title}\n  ${count(xs).slice(0, most).map(([x, n]) => `${x} ${n}`).join(', ')}`);

async function main() {
  const all = await bring();
  const id = arg('id');
  if (id) {
    const e = all.find((x) => x.run.id.startsWith(id));
    if (!e) throw new Error(`No run starts with "${id}"`);
    const { acts, ...about } = e.run;
    console.log(about, '\n');
    const r = replay(e.run);
    for (const x of r.results) console.log(`target ${x.day}: ${x.total} / ${x.target} ${x.passed ? '✔' : '✘'}  ${(x.hands ?? []).map((h) => `${h.id} ${h.extra}`).join(', ')}`);
    console.log(`\nfriends: ${r.save.friends.join(', ') || 'none'}\nclout: ${r.save.clout}${r.differs ? `\nNot the same run from here: ${r.differs}` : ''}\n\n${acts}`);
    return;
  }
  const real = all.filter((e) => !e.run.test);
  const same = real.filter((e) => e.run.v === gameVersion());
  const played = same.map((e) => ({ ...e, r: replay(e.run) }));
  const good = played.filter((p) => !p.r.differs);
  const won = good.filter((p) => p.r.save.runWon);
  const lost = good.filter((p) => p.r.save.runOver && !p.r.save.runWon);
  const left = good.filter((p) => p.run.acts.endsWith(' X'));
  console.log(`${all.length} runs: ${all.length - real.length} in Test mode, ${real.length - same.length} of another version, ${played.length - good.length} that don't play the same`);
  console.log(`\n${good.length} played again: ${won.length} won, ${lost.length} lost, ${left.length} left for another, ${good.length - won.length - lost.length - left.length} not finished`);
  if (won.length + lost.length) console.log(`Wins: ${Math.round((100 * won.length) / (won.length + lost.length))}% of the finished ones`);
  for (const d of [...new Set(good.map((p) => p.run.difficulty ?? 1))].sort()) {
    const on = (ps: typeof good) => ps.filter((p) => (p.run.difficulty ?? 1) === d).length;
    console.log(`Difficulty ${d}: ${on(won)} won, ${on(lost)} lost`);
  }
  list('Lost on target', lost.map((p) => String(p.r.results.length)));
  list('Left on target', left.map((p) => String(p.r.save.day)));
  list('Friends at the end', good.flatMap((p) => p.r.save.friends), 30);
  list('…in the runs won', won.flatMap((p) => p.r.save.friends), 30);
  list('Hits', good.flatMap((p) => p.r.results.flatMap((x) => (x.hands ?? []).map((h) => h.id))));
  for (const p of played.filter((x) => x.r.differs)) console.log(`\n${p.run.id.slice(0, 6)}: ${p.r.differs}`);
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
