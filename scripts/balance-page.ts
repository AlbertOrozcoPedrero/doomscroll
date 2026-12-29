/**
 * The balance lab's results as one HTML page with charts, where you choose a test and compare it with another:
 * reports/sim/balance.html (plays nothing, reads saved results).
 *
 *   npx tsx scripts/balance-page.ts [folder with the tests, default reports/sim/lab]
 *
 * Every folder run-… in it is one test: about.json ({ name, changes: string[], notes: [title, text][] }) and
 * B-all (every player), B-chars (every pair × 5 players), B-power, B-gift (each friend from the start), B-easy, B-hard;
 * B-break and B-combos if it has them. What it works out is kept as data.json in the folder (delete it to do it again).
 *
 * "Expected": how often the same player with the same character wins once it's alive on that day. Without it anything
 * bought late looks good, because you have to survive to buy it.
 */
import fs from 'fs';
import path from 'path';
import { ABILITIES } from '../src/game/abilities';
import { BASE } from '../src/game/balance';
import { BOSSES } from '../src/game/bosses';
import { bossFor } from '../src/game/run';
import { newSave } from '../src/game/economy';
import { CHARACTER_MAP } from '../src/game/characters';
import { FRIEND_MAP, friendPrice, FRIENDS, friendText } from '../src/game/friends';
import { HAND_IDS, HAND_NAMES } from '../src/game/hands';
import { OBJECTS, objectText } from '../src/game/objects';
import { BOT_MAP, BREAK_BOTS, HABIT_BOTS, PEOPLE_BOTS, PLAN_BOTS, SKILL_BOTS, THEME_BOTS } from '../src/game/sim/bots';

interface Mini { seed: number; won: boolean; survived: number; m: (number | null)[]; friends: string[]; log: [number, string, string, number][]; packs: string[][]; shown: string[]; clout: number[]; top?: number[]; kinds: Record<string, number>; posts: number; boss: Record<string, [number, number]>; diedOn: number | null }
const root = process.argv[2] ?? 'reports/sim/lab';
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const med = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)] ?? 0;
const r3 = (x: number) => Math.round(x * 1000) / 1000;
const r1 = (x: number) => Math.round(x * 10) / 10;
const plain = (t: string) => t.replace(/\[type:(\w+)\]/g, '$1').replace(/\[tag:(\w+)\]/g, '#$1').replace(/\[icon:\w+\]\s?/g, '').replace(/\s+/g, ' ');
const wr = (rs: Mini[]) => r3(mean(rs.map((r) => +r.won)));
const nights = (rs: Mini[]) => r1(mean(rs.map((r) => r.survived)));
const LAST = 21;
const FIVE = ['p.casual', 'careful', 'p.regular', 'p.sharp', 'planner'];
const NAMES: Record<string, string> = { 'p.casual': 'Casual', careful: 'Careful', 'p.regular': 'Regular', 'p.sharp': 'Good', planner: 'Planner', random: 'Random', 'p.new': 'New player' };

/** The lab's combos (scripts/balance-lab.ts COMBOS), as the page calls them */
const COMBO_NAMES: Record<string, string> = {
  nothing: 'Nothing (the same player)', fullgrow: 'tripledouble.grow.like.1', 'fullgrow+copy': 'tripledouble.grow.like.1, copied', 'fullgrow+clout+copy': 'tripledouble.grow.like.1, copied, + clout.seen.3',
  'two growers': 'Both growing friends', 'clout+pay+pay': 'clout.seen.3 + two that pay', 'times x4': 'Four ×Rush friends', uncommons: 'Uncommon crew', 'saved+saves': 'Saves Legend + 2 saves',
  'saved+saves+copy': 'Saves Legend, copied, + 2 saves', 'rarity legend + 2 gods': 'Rarity Legend + 2 perfect posts',  clout5: 'Clout gives Rush', 'clout5+pay': 'Clout gives Rush + rule.pay.3', fifth: '5th post ×2', 'fifth+again': '5th post ×2 + rule.again', used: '× per object used', 'used+object': '× per object used + rule.object',
  encore: 'Copies your last object', clone: 'Clones a post', 'clean+thin': 'rule.clean + thin.like.1', 'clone+joined': 'Clones a post + joined.like.2',
  '1 god': '1 perfect post', '2 gods': '2 perfect posts', '4 gods': '4 perfect posts', '6 gods': '6 perfect posts',
  '+30 clout': '30 clout more', '+60 clout': '60 clout more',
};

function build(dir: string) {
const load = (n: string) => JSON.parse(fs.readFileSync(path.join(dir, `${n}.json`), 'utf8'));
const rowsOf = (n: string) => load(n).rows as Record<string, Mini[]>;
const all = rowsOf('B-all');
const chars = rowsOf('B-chars');

// ——— players ———
const GROUPS = { People: PEOPLE_BOTS, 'Ways to play': SKILL_BOTS, 'Shopping habits': HABIT_BOTS, 'Plans': PLAN_BOTS, 'One kind of post': THEME_BOTS, 'Trying to break it': BREAK_BOTS };
const players = Object.entries(GROUPS).flatMap(([group, bots]) => bots.filter((b) => all[b.id]).map((b) => ({ id: b.id, label: NAMES[b.id] ?? b.label, about: b.about ?? '', group, wr: wr(all[b.id]), n: all[b.id].length, nights: nights(all[b.id]) })));
const diff = ['random', 'p.new', ...FIVE].map((id) => ({ label: NAMES[id], easy: wr(rowsOf('B-easy')[id]), normal: wr(all[id]), hard: wr(rowsOf('B-hard')[id]) }));

// ——— characters ———
const paired = (a: Mini[], b: Mini[]) => {
  const by = new Map(b.map((r) => [r.seed, r]));
  const d = a.map((r) => +r.won - +by.get(r.seed)!.won);
  const m = mean(d);
  return { d: r3(m), se: r3(Math.sqrt(mean(d.map((x) => (x - m) ** 2)) / d.length)), n: d.length };
};
const pairs = ['none', ...Object.keys(ABILITIES)].map((c) => ({
  id: c,
  name: c === 'none' ? 'No character' : `${CHARACTER_MAP[c].name} & ${CHARACTER_MAP[CHARACTER_MAP[c].pair].name}`,
  text: c === 'none' ? 'The plain game' : plain(ABILITIES[c as keyof typeof ABILITIES].text),
  by: FIVE.map((b) => ({ wr: wr(chars[`${b}/${c}`]), nights: nights(chars[`${b}/${c}`]), ...paired(chars[`${b}/${c}`], chars[`${b}/none`]) })),
}));

// ——— the runs everything about items reads: the five players, with and without characters ———
const week = (d: number) => (d <= 7 ? 0 : d <= 14 ? 1 : 2);
interface Row { bot: string; rs: Mini[]; exp: number[]; exp3: number }
const rows: Row[] = [...FIVE.map((b) => ({ bot: b, rs: all[b] })), ...Object.entries(chars).map(([k, rs]) => ({ bot: k.split('/')[0], rs }))].map(({ bot, rs }) => ({
  bot, rs,
  // win rate of the ones still alive on each day
  exp: Array.from({ length: LAST + 2 }, (_, d) => mean(rs.filter((r) => r.survived >= d - 1).map((r) => +r.won))),
  exp3: mean(rs.filter((r) => r.survived >= 14).map((r) => +r.won)),
}));
const alive = FIVE.map((b) => { const rs = rows.filter((r) => r.bot === b).flatMap((r) => r.rs); return { label: NAMES[b], n: rs.length, v: Array.from({ length: LAST + 1 }, (_, d) => r3(rs.filter((r) => r.survived >= d).length / rs.length)) }; });
const lose = FIVE.map((b) => { const rs = rows.filter((r) => r.bot === b).flatMap((r) => r.rs); return { label: NAMES[b], v: Array.from({ length: LAST }, (_, i) => { const at = rs.filter((r) => r.survived >= i); return at.length ? r3(at.filter((r) => r.diedOn === i + 1).length / at.length) : 0; }) }; });
const margin = FIVE.map((b) => { const rs = rows.filter((r) => r.bot === b).flatMap((r) => r.rs); return { label: NAMES[b], v: Array.from({ length: LAST }, (_, i) => Math.round(med(rs.map((r) => r.m[i]).filter((x): x is number => x !== null && x !== undefined)) * 100) / 100) }; });
const bank = FIVE.map((b) => { const rs = rows.filter((r) => r.bot === b).flatMap((r) => r.rs); return { label: NAMES[b], v: Array.from({ length: LAST }, (_, i) => r1(mean(rs.map((r) => r.clout[i]).filter((x) => x !== undefined)))) }; });
const hands = FIVE.map((b) => { const rs = rows.filter((r) => r.bot === b).flatMap((r) => r.rs); const t = HAND_IDS.map((h) => rs.reduce((a, r) => a + (r.kinds[h] ?? 0), 0)); const s = t.reduce((a, x) => a + x, 0); return { label: NAMES[b], v: t.map((x) => r3(x / s)) }; });
// (which boss came on which night: the seed says)
const bossWeek: Record<string, [number, number][]> = {};
for (const r of rows.flatMap((q) => q.rs)) {
  const save = newSave(r.seed);
  for (const day of [6, 7, 13, 14, 20, 21]) {
    const id = bossFor(save, day);
    if (!id || r.survived < day - 1 || r.m[day - 1] == null) continue;
    const x = (bossWeek[id] ??= [[0, 0], [0, 0], [0, 0]])[week(day)];
    x[0]++;
    if (r.diedOn === day) x[1]++;
  }
}
const bosses = BOSSES.map((x) => {
  const by = [null, ...FIVE].map((b) => { let f = 0, l = 0; for (const r of rows.filter((q) => !b || q.bot === b).flatMap((q) => q.rs)) if (r.boss[x.id]) { f += r.boss[x.id][0]; l += r.boss[x.id][1]; } return { n: f, lost: r3(l / Math.max(1, f)) }; });
  return { id: x.id, name: x.name, tier: x.tier, text: plain(x.description), by, wk: (bossWeek[x.id] ?? []).map(([n, l]) => ({ n, lost: r3(l / Math.max(1, n)) })) };
}).filter((x) => x.by[0].n);

// ——— items ———
/** Runs that got something on a day: how many, how often they won, how often they were expected to */
class Tally { n = 0; w = 0; e = 0; v = 0; add(won: boolean, exp: number) { this.n++; this.w += +won; this.e += exp; this.v += exp * (1 - exp); } out() { return this.n ? { n: this.n, wr: r3(this.w / this.n), exp: r3(this.e / this.n), d: r3((this.w - this.e) / this.n), se: r3(Math.sqrt(this.v) / this.n) } : { n: 0, wr: 0, exp: 0, d: 0, se: 0 }; } }
interface Item { runs: number; seen: number; took: number; buys: number; picks: number; offered: number; used: number; sold: number; days: number; late: number; T: Tally; W: Tally[]; END: Tally }
const itemsOf = (bot: string | null) => {
  const t = new Map<string, Item>();
  const of = (k: string) => { let x = t.get(k); if (!x) t.set(k, (x = { runs: 0, seen: 0, took: 0, buys: 0, picks: 0, offered: 0, used: 0, sold: 0, days: 0, late: 0, T: new Tally(), W: [new Tally(), new Tally(), new Tally()], END: new Tally() })); return x; };
  const any = { friend: [new Tally(), new Tally(), new Tally()], object: [new Tally(), new Tally(), new Tally()] };
  const spend: Record<string, number> = {};
  let runs = 0, late = 0;
  for (const row of rows) {
    if (bot && row.bot !== bot) continue;
    for (const r of row.rs) {
      runs++;
      if (r.survived >= 14) { late++; for (const f of new Set(r.friends)) { of(`friend:${f}`).late++; of(`friend:${f}`).END.add(r.won, row.exp3); } }
      const seen = new Set(r.shown), first = new Map<string, number>(), sold = new Set<string>(), bought = new Set<string>();
      for (const [day, what, key, cost] of r.log) {
        const x = of(key);
        if (what === 'buy') { x.buys++; bought.add(key); const k = key.split(':')[0]; spend[k] = (spend[k] ?? 0) + cost; }
        if (what === 'pick') x.picks++;
        if (what === 'use') x.used++;
        if (what === 'sell') sold.add(key);
        if ((what === 'buy' || what === 'pick') && !first.has(key)) first.set(key, day);
      }
      for (const k of seen) { of(k).seen++; if (bought.has(k)) of(k).took++; }
      for (const k of sold) if (first.has(k)) of(k).sold++;
      for (const p of r.packs) for (const o of p) of(`${o in FRIEND_MAP ? 'friend' : 'object'}:${o}`).offered++;
      for (const [k, d] of first) {
        const x = of(k); x.runs++; x.days += d; x.T.add(r.won, row.exp[d]); x.W[week(d)].add(r.won, row.exp[d]);
        const kind = k.split(':')[0]; if (kind === 'friend' || kind === 'object') any[kind][week(d)].add(r.won, row.exp[d]);
      }
    }
  }
  const out = (k: string) => { const x = of(k); return { runs: r3(x.runs / runs), n: x.runs, seen: r3(x.seen / runs), took: r3(x.took / Math.max(1, x.seen)), buys: r1((100 * x.buys) / runs), picks: r1((100 * x.picks) / runs), offered: x.offered, pickRate: r3(x.picks / Math.max(1, x.offered)), used: r1((100 * x.used) / runs), sold: r3(x.sold / Math.max(1, x.runs)), day: r1(x.days / Math.max(1, x.runs)), late: r3(x.late / Math.max(1, late)), all: x.T.out(), wk: x.W.map((w) => w.out()), end: x.END.out() }; };
  return {
    runs, late, spend: Object.fromEntries(Object.entries(spend).map(([k, v]) => [k, r1(v / runs)])),
    any: { friend: any.friend.map((x) => x.out()), object: any.object.map((x) => x.out()) },
    friends: Object.fromEntries(FRIENDS.map((f) => [f.id, out(`friend:${f.id}`)])),
    objects: Object.fromEntries(OBJECTS.map((o) => [o.id, out(`object:${o.id}`)])),
    packs: Object.fromEntries([...t.keys()].filter((k) => k.startsWith('objectPack:')).sort().map((k) => [k.split(':')[1], out(k)])),
    vouchers: Object.fromEntries([...t.keys()].filter((k) => k.startsWith('voucher:')).sort().map((k) => [k.split(':')[1], out(k)])),
  };
};
const items = Object.fromEntries([['all', null], ...FIVE.map((b) => [b, b])].map(([k, b]) => [k, itemsOf(b as string | null)]));

// ——— two friends together, in runs that got to the last week ———
const duo = new Map<string, Tally>();
for (const row of rows) for (const r of row.rs) if (r.survived >= 14) { const fs2 = [...new Set(r.friends)].sort(); for (let i = 0; i < fs2.length; i++) for (let j = i + 1; j < fs2.length; j++) { const k = `${fs2[i]}|${fs2[j]}`; if (!duo.has(k)) duo.set(k, new Tally()); duo.get(k)!.add(r.won, row.exp3); } }
const duos = [...duo].map(([k, t]) => ({ k: k.split('|'), ...t.out() })).filter((x) => x.n >= 100);

// ——— the exact tests: what one friend adds to a night, and a run that starts with it ———
const boards = load('B-power').boards as { day: number; add: Record<string, number> }[];
const DAYS = [3, 8, 15];
const by: Record<string, number[][]> = {};
for (const x of boards) for (const [k, v] of Object.entries(x.add)) (by[k] ??= DAYS.map(() => []))[DAYS.indexOf(x.day)].push(v);
const power = Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v.map((xs) => (xs.length < 10 ? null : r3(mean(xs))))]));
const giftRows = rowsOf('B-gift');
const gift = Object.fromEntries(Object.entries(giftRows).filter(([k]) => k !== 'nothing').map(([k, rs]) => { const z = new Map(giftRows.nothing.map((r) => [r.seed, r])); const dn = rs.map((r) => r.survived - z.get(r.seed)!.survived); return [k, { ...paired(rs, giftRows.nothing), wr: wr(rs), nights: r1(mean(dn)) }]; }));

const total = [all, chars, rowsOf('B-easy'), rowsOf('B-hard'), giftRows].flatMap((x) => Object.values(x)).reduce((a, x) => a + x.length, 0);
return {
  when: load('B-all').when.slice(0, 10), total, five: FIVE.map((b) => NAMES[b]), fiveIds: FIVE, players, diff, pairs, alive, lose, margin, bank, hands, handNames: HAND_IDS.map((h) => HAND_NAMES[h]), bosses, items, duos, power, gift,
  giftBase: { wr: wr(giftRows.nothing), n: giftRows.nothing.length }, itemRuns: items.all.runs,
  meta: {
    friends: Object.fromEntries(FRIENDS.map((f) => [f.id, { e: f.emoji, r: f.rarity, p: friendPrice(f, BASE), t: plain(friendText(f)) }])),
    objects: Object.fromEntries(OBJECTS.map((o) => [o.id, { e: o.emoji, r: o.tier, p: BASE.objects.price[o.tier], t: plain(objectText(o)), only: o.only ?? '' }])),
  },
};
}

/** The players and combos that try to break the game: how big their best hand of a run got, against that night's target */
function breaking(dir: string) {
  const rows = (n: string): Record<string, Mini[]> => (fs.existsSync(path.join(dir, `${n}.json`)) ? JSON.parse(fs.readFileSync(path.join(dir, `${n}.json`), 'utf8')).rows : {});
  const out = (label: string, about: string, rs: Mini[]) => {
    const top = rs.map((r) => Math.max(0, ...(r.top ?? []))).sort((x, y) => x - y);
    const held = rs.map((r) => Math.max(0, ...r.clout)).sort((x, y) => x - y);
    const at = (xs: number[], p: number) => xs[Math.floor((xs.length - 1) * p)] ?? 0;
    return { label, about, n: rs.length, wr: wr(rs), nights: nights(rs), med: at(top, 0.5), p90: at(top, 0.9), max: at(top, 1), over: [2, 5, 10, 100, 1000].map((x) => r3(mean(top.map((t) => +(t >= x))))), held: at(held, 0.5), heldMax: at(held, 1) };
  };
  const all = rows('B-all');
  const players = [
    ...FIVE.filter((b) => all[b]?.[0]?.top).map((b) => out(NAMES[b], BOT_MAP[b].about ?? '', all[b])),
    ...Object.entries(rows('B-break')).map(([k, rs]) => out(BOT_MAP[k].label, BOT_MAP[k].about ?? '', rs)),
  ];
  const combos = Object.entries(rows('B-combos')).map(([k, rs]) => out(COMBO_NAMES[k] ?? k, k, rs));
  return { players, combos };
}

/** Friends whose number (and so whose name) changed between tests: old → new */
const RENAMED: Record<string, string> = {
  'five.like.x2': 'penta.like.x3', 'five.like.x3': 'penta.like.x3', 'four.like.x1.5': 'quad.like.x1.5', 'full.like.4': 'tripledouble.like.4', 'full.grow.like.1': 'tripledouble.grow.like.1',
  'twopair.seen.15': 'doubledouble.seen.15', 'twopair.like.3': 'doubledouble.like.3', 'rule.fullpay.3': 'rule.tripledoublepay.3', 'rule.hands.1': 'rule.likes.5',
  'rule.skips.4': 'rule.skips.6', 'clout5.like.1': 'clout5.like.2', 'used.like.x0.1': 'used.like.x0.2',
};
const runs = fs.readdirSync(root).filter((d) => d.startsWith('run-') && fs.existsSync(path.join(root, d, 'about.json'))).sort().map((d) => {
  const dir = path.join(root, d);
  const kept = path.join(dir, 'data.json');
  const data = fs.existsSync(kept) ? JSON.parse(fs.readFileSync(kept, 'utf8')) : { ...build(dir), breaking: breaking(dir) };
  if (!data.breaking) data.breaking = breaking(dir);
  fs.writeFileSync(kept, JSON.stringify(data));
  return { ...data, id: d, ...JSON.parse(fs.readFileSync(path.join(dir, 'about.json'), 'utf8')) };
});
const tpl = fs.readFileSync(path.join(__dirname, 'balance-page.html'), 'utf8');
fs.writeFileSync('reports/sim/balance.html', tpl.replace('/*DATA*/null', () => JSON.stringify({ runs, renamed: RENAMED }).replace(/</g, '\\u003c')));
console.log(`reports/sim/balance.html · ${runs.map((r) => `${r.id}: ${r.total} runs`).join(' · ')}`);
