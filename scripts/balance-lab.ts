/**
 * Balance lab: plays whole runs with every strategy, on all cores, and prints how each did. It can try other numbers
 * without changing the game: a change is applied inside the lab only.
 *
 *   npx tsx scripts/balance-lab.ts skills  --seeds=200     how to play (random … expert)
 *   npx tsx scripts/balance-lab.ts builds  --seeds=200     what to build (a category, each filter, rarity, hashtag)
 *   npx tsx scripts/balance-lab.ts friends --seeds=200     what one friend is worth: the expert starts with it
 *   npx tsx scripts/balance-lab.ts layers  --seeds=200     what a layer is worth: the expert starts with 4 posts that have it
 *   npx tsx scripts/balance-lab.ts power --seeds=28        how much each friend and object adds to a night (quick, precise)
 *   … --bots=planner,careful       only these
 *   … --set='{"balance":{"editions":{"hypedChips":15}},"friends":{"pets.seen.4":{"add":3}},"objects":{"make.bw":{"tier":"uncommon"}}}'
 *   … --name=try1                  saved as reports/sim/lab/<name>.json, to compare: --vs=<name>
 *   … --difficulty=hard
 *   … --off=friends,objects       never buys these (sim/core.ts COMPONENTS)
 *
 * The same seeds every time, so two sets of numbers are compared on the same runs.
 */
import { fork } from 'child_process';
import { buildSync } from 'esbuild';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { RunRecord, SimParams } from '../src/game/sim/core';

interface Job { row: string; bot: string; seeds: number[]; params: Partial<SimParams>; power?: boolean }
interface Tweaks { balance?: object; friends?: Record<string, object>; objects?: Record<string, object> }
/** What a run boils down to */
interface Mini { seed: number; won: boolean; survived: number; m: (number | null)[]; friends: string[]; layers: Record<string, number>; bought: string[]; shown: string[]; sold: string[]; clout: number[]; kinds: Record<string, number>; posts: number; skipped: number; putBack: number; boss: Record<string, [number, number]>; diedOn: number | null }

const POWER_DAYS = [3, 8, 15];
const args = process.argv.slice(2);
const arg = (k: string, d = '') => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;

const merge = (to: any, from: any) => {
  for (const k of Object.keys(from)) {
    if (from[k] && typeof from[k] === 'object' && !Array.isArray(from[k]) && to[k]) merge(to[k], from[k]);
    else to[k] = from[k];
  }
};
/** The other numbers, before anything reads them */
async function tweak(t: Tweaks) {
  // (a wrong key would be ignored, and the comparison would compare nothing)
  for (const k of Object.keys(t)) if (!['balance', 'friends', 'objects'].includes(k)) throw new Error(`--set takes balance, friends and objects, not ${k}`);
  merge((await import('../src/game/balance')).BASE, t.balance ?? {});
  const { FRIEND_MAP } = await import('../src/game/friends');
  const { OBJECT_MAP } = await import('../src/game/objects');
  for (const [map, xs] of [[FRIEND_MAP, t.friends], [OBJECT_MAP, t.objects]] as const)
    for (const [id, x] of Object.entries(xs ?? {})) {
      const hits = Object.keys(map).filter((k) => new RegExp(`^${id.replace(/\./g, '\\.').replace(/\*/g, '.*')}$`).test(k));
      if (!hits.length) throw new Error(`Nothing is called ${id}`);
      for (const h of hits) merge(map[h], x);
    }
}

function mini(r: RunRecord): Mini {
  const played = r.nights.filter((n) => !n.skipped);
  const kinds: Record<string, number> = {};
  const boss: Mini['boss'] = {};
  for (const n of played) {
    for (const [k, v] of Object.entries(n.play?.kinds ?? {})) kinds[k] = (kinds[k] ?? 0) + (v ?? 0);
    if (n.boss) boss[n.boss] = [(boss[n.boss]?.[0] ?? 0) + 1, (boss[n.boss]?.[1] ?? 0) + (n.passed ? 0 : 1)];
  }
  const buys = r.decisions.filter((d) => d.t === 'shop.friend' || d.t === 'shop.object' || d.t === 'shop.objectPack' || d.t === 'shop.pack' || d.t === 'shop.offer' || d.t === 'shop.voucher');
  const sum = (f: (p: NonNullable<RunRecord['nights'][number]['play']>) => number) => played.reduce((a, n) => a + (n.play ? f(n.play) : 0), 0) / Math.max(1, played.length);
  return {
    seed: r.seed, won: r.won, survived: r.survived, diedOn: r.diedOn,
    m: r.nights.map((n) => (n.skipped ? null : Math.round(n.margin * 100) / 100)),
    friends: r.final.friends, layers: r.final.layers, bought: buys.map((d) => `${d.kind}:${d.key}`), sold: r.decisions.filter((d) => d.t === 'shop.sell').map((d) => d.key),
    shown: [...new Set(r.decisions.flatMap((d) => (d.t.startsWith('shop.') ? (d.options ?? []).filter((o) => /^(friend|object):/.test(o)).map((o) => `${d.day}|${o}`) : [])))].map((x) => x.split('|')[1]),
    clout: r.nights.map((n) => n.bank), kinds, posts: sum((_) => 0) + played.reduce((a, n) => a + n.posts, 0) / Math.max(1, played.length), skipped: sum((p) => p.skipped), putBack: sum((p) => p.putBack), boss,
  };
}

async function worker() {
  await tweak(JSON.parse(process.env.LAB_SET || '{}'));
  const { simulateRun } = await import('../src/game/sim/core');
  const { BOT_MAP } = await import('../src/game/sim/bots');
  const { power } = await import('../src/game/sim/bots');
  const { FRIENDS } = await import('../src/game/friends');
  const { OBJECTS } = await import('../src/game/objects');
  const { maxPosts } = await import('../src/game/objectPack');
  const { HAND_IDS } = await import('../src/game/hands');
  const { getBalance } = await import('../src/game/balance');
  // each run's boards: what every friend it doesn't have, and every object (on one post, and on as many as in a pack), adds
  const boardsOf = (seed: number, j: Job) =>
    (simulateRun(seed, BOT_MAP[j.bot], { ...j.params, boards: POWER_DAYS }).boards ?? []).map((s) => ({
      day: s.day,
      add: Object.fromEntries([
        ...FRIENDS.filter((f) => !s.friends.includes(f.id)).map((f) => [f.id, power(s, { friend: f.id })]),
        ...HAND_IDS.map((h) => [`level.${h}`, power(s, { level: h })]),
        ...OBJECTS.filter((o) => maxPosts(o, getBalance('normal')) > 0).flatMap((o) => [[o.id, power(s, { gives: o.gives, n: 1 })], ...(maxPosts(o, getBalance('normal')) > 1 ? [[`${o.id} (pack)`, power(s, { gives: o.gives, n: maxPosts(o, getBalance('normal')) })]] : [])]),
      ]),
    }));
  process.on('message', (j: Job) => process.send!({ row: j.row, runs: j.seeds.flatMap((s): unknown[] => (j.power ? boardsOf(s, j) : [mini(simulateRun(s, BOT_MAP[j.bot], j.params))])) }));
  process.send!('ready');
}

async function runJobs(jobs: Job[]): Promise<Map<string, Mini[]>> {
  const out = new Map<string, Mini[]>(jobs.map((j) => [j.row, []]));
  // the lab as one plain file: the workers start and run faster
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lab-')), 'worker.cjs');
  buildSync({ entryPoints: [__filename], bundle: true, platform: 'node', format: 'cjs', outfile: file, external: ['esbuild'], logLevel: 'error' });
  const queue = jobs.slice();
  // (two cores stay free for you)
  const n = Math.min(queue.length, Math.max(1, os.cpus().length - 2));
  await Promise.all(
    Array.from({ length: n }, () => new Promise<void>((done, fail) => {
      const w = fork(file, ['worker'], { execArgv: [], env: { ...process.env, NODE_PATH: path.resolve('node_modules'), LAB_SET: arg('set', '{}') } });
      const next = () => { const j = queue.shift(); if (j) w.send(j); else { w.disconnect(); done(); } };
      w.on('message', (m: any) => { if (m !== 'ready') out.get(m.row)!.push(...m.runs); next(); });
      w.on('exit', (c) => c && fail(new Error(`a worker stopped (${c})`)));
    })),
  );
  for (const xs of out.values()) xs.sort((a, z) => (a.seed ?? 0) - (z.seed ?? 0));
  return out;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const quant = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) * p)] ?? 0;
const pct = (v: number) => `${(v * 100).toFixed(0)}%`;
const sd = (xs: number[]) => { const m = mean(xs); return Math.sqrt(mean(xs.map((x) => (x - m) ** 2))); };

async function main() {
  const exp = args[0];
  const seeds = Array.from({ length: Number(arg('seeds', '100')) }, (_, i) => Number(arg('from', '1000')) + i * 7919);
  const t0 = Date.now();
  await tweak(JSON.parse(arg('set', '{}')));
  const { OLD_SHOP } = await import('../src/game/sim/core');
  const { SKILL_BOTS, THEME_BOTS } = await import('../src/game/sim/bots');
  const { FRIENDS } = await import('../src/game/friends');
  const { OBJECTS } = await import('../src/game/objects');
  const isPost = (o: (typeof OBJECTS)[number]) => ['type', 'filter', 'rarity', 'seal', 'bonus', 'copy', 'delete'].includes(o.gives.kind);
  const only = arg('bots') ? arg('bots').split(',') : null;
  const base = { difficulty: arg('difficulty', 'normal') as SimParams['difficulty'], off: [...OLD_SHOP, ...(arg('off') ? arg('off').split(',') : [])] as SimParams['off'] };
  const rows: { row: string; bot: string; params: Partial<SimParams> }[] =
    exp === 'skills' ? SKILL_BOTS.map((b) => ({ row: b.id, bot: b.id, params: base }))
    : exp === 'builds' ? THEME_BOTS.map((b) => ({ row: b.id, bot: b.id, params: base }))
    : exp === 'friends' ? [{ row: 'nothing', bot: 'planner', params: base }, { row: '+5 clout', bot: 'planner', params: { ...base, give: { clout: 5 } } }, ...FRIENDS.map((f) => ({ row: f.id, bot: 'planner', params: { ...base, give: { friends: [f.id] } } }))]
    : exp === 'layers' ? [{ row: 'nothing', bot: 'planner', params: base }, ...OBJECTS.filter(isPost).map((o) => ({ row: o.id, bot: 'planner', params: { ...base, give: { posts: [{ gives: o.gives, n: 4 }] } } }))]
    : [];
  if (exp === 'power') {
    const jobs: Job[] = [];
    for (let i = 0; i < seeds.length; i += 1) jobs.push({ row: 'power', bot: arg('bots', 'planner'), seeds: [seeds[i]], params: base, power: true });
    const boards = (await runJobs(jobs)).get('power') as unknown as { day: number; add: Record<string, number> }[];
    const at = (d: number, k: string) => boards.filter((x) => x.day === d && k in x.add).map((x) => x.add[k]);
    const keys = [...new Set(boards.flatMap((x) => Object.keys(x.add)))];
    const cell = (d: number, k: string) => { const xs = at(d, k); return xs.length < 3 ? '     –      ' : `${(mean(xs) * 100).toFixed(1).padStart(5)} (${(quant(xs, 0.9) * 100).toFixed(0).padStart(3)})`; };
    console.log(`${seeds.length} runs, ${((Date.now() - t0) / 1000).toFixed(0)}s. % added to a night, mean (best tenth), on the expert's boards before night ${POWER_DAYS.join(', ')}\n`);
    for (const k of keys.sort((a, z) => mean(at(8, z)) - mean(at(8, a)))) console.log(`${k.padEnd(28)} ${POWER_DAYS.map((d) => cell(d, k)).join('   ')}`);
    return;
  }
  if (!rows.length) return console.log('Which one? skills, builds, friends or layers');
  const picked = rows.filter((r) => !only || r.row === 'nothing' || only.includes(r.row));
  const jobs: Job[] = [];
  for (let i = 0; i < seeds.length; i += 5) for (const r of picked) jobs.push({ ...r, seeds: seeds.slice(i, i + 5) });
  const out = await runJobs(jobs);

  const dir = 'reports/sim/lab';
  fs.mkdirSync(dir, { recursive: true });
  const name = arg('name', exp);
  const vsFile = arg('vs') && path.join(dir, `${arg('vs')}.json`);
  const vs = vsFile ? (JSON.parse(fs.readFileSync(vsFile, 'utf8')).rows as Record<string, Mini[]>) : null;
  const zero = out.get('nothing');
  console.log(`${seeds.length} runs each, ${((Date.now() - t0) / 1000).toFixed(0)}s\n`);
  console.log(`${'row'.padEnd(20)} wins  nights  wk1  wk2  wk3 (median × target)  posts skip back | hands: 5 / 4 / full / 3 / 2p / none`);
  for (const [row, rs] of out) {
    const wk = (w: number) => quant(rs.flatMap((r) => r.m.slice(w * 7, w * 7 + 7).filter((x): x is number => x !== null)), 0.5).toFixed(1).padStart(4);
    const all = rs.reduce((a, r) => a + Object.values(r.kinds).reduce((x, y) => x + y, 0), 0) || 1;
    const k = ['five', 'four', 'full', 'triple', 'twoPair', 'none'].map((id) => pct(rs.reduce((a, r) => a + (r.kinds[id] ?? 0), 0) / all)).join(' / ');
    const old = zero ?? vs?.[row];
    const diff = old && old !== rs && old.length === rs.length ? (() => { const d = rs.map((r, i) => r.survived - old[i].survived); const w = rs.map((r, i) => +r.won - +old[i].won); return `  | vs: ${mean(w) >= 0 ? '+' : ''}${(mean(w) * 100).toFixed(0)}±${((196 * sd(w)) / Math.sqrt(w.length)).toFixed(0)} pts wins, ${mean(d) >= 0 ? '+' : ''}${mean(d).toFixed(1)}±${((1.96 * sd(d)) / Math.sqrt(d.length)).toFixed(1)} nights`; })() : '';
    console.log(`${row.padEnd(20)} ${pct(mean(rs.map((r) => +r.won))).padStart(4)}  ${mean(rs.map((r) => r.survived)).toFixed(1).padStart(5)} ${wk(0)} ${wk(1)} ${wk(2)}                        ${mean(rs.map((r) => r.posts)).toFixed(0).padStart(3)}  ${mean(rs.map((r) => r.skipped)).toFixed(1)}  ${mean(rs.map((r) => r.putBack)).toFixed(1)} | ${k}${diff}`);
  }
  // what the runs were made of: the friends they ended with, and how many posts had each layer
  if (exp === 'skills' || exp === 'builds')
    for (const [row, rs] of out) {
      const n: Record<string, number> = {};
      for (const f of rs.flatMap((r) => r.friends)) n[f] = (n[f] ?? 0) + 1 / rs.length;
      const long = rs.filter((r) => r.survived >= 14);
      const l: Record<string, number> = {};
      for (const r of long) for (const [k, v] of Object.entries(r.layers)) l[k] = (l[k] ?? 0) + v / long.length;
      console.log(`\n${row}: ${Object.entries(n).sort((a, z) => z[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} ${pct(v)}`).join(', ')}\n   posts after 14+ nights: ${Object.entries(l).filter(([k]) => !['pets', 'food', 'fitness', 'travel', 'ads'].includes(k)).sort((a, z) => z[1] - a[1]).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')}; clout left ${mean(rs.map((r) => r.clout.at(-1) ?? 0)).toFixed(0)}`);
      const dead: Record<number, number> = {};
      const boss: Record<string, [number, number]> = {};
      const buys: Record<string, number> = {};
      for (const r of rs) {
        if (r.diedOn) dead[r.diedOn] = (dead[r.diedOn] ?? 0) + 1;
        for (const [k, [a, b]] of Object.entries(r.boss)) boss[k] = [(boss[k]?.[0] ?? 0) + a, (boss[k]?.[1] ?? 0) + b];
        for (const b of r.bought) { const k = /^(object|friend):/.test(b) ? b.split(':')[1] : b; buys[k] = (buys[k] ?? 0) + 1 / rs.length; }
      }
      console.log(`   lost on night: ${Object.entries(dead).map(([d, k]) => `${d}:${k}`).join(' ') || '–'} | bosses lost: ${Object.entries(boss).map(([k, [a, b]]) => `${k} ${pct(b / a)}`).join(', ')}\n   bought a run: ${Object.entries(buys).sort((a, z) => z[1] - a[1]).slice(0, 22).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')}`);
    }
  fs.writeFileSync(path.join(dir, `${name}.json`), JSON.stringify({ when: new Date().toISOString(), set: JSON.parse(arg('set', '{}')), rows: Object.fromEntries(out) }));
  console.log(`\nsaved: ${path.join(dir, `${name}.json`)}`);
}

void (args[0] === 'worker' ? worker() : main());
