/**
 * Seen hands lab: how much hands add, against the night targets and the old combos.
 *   npx tsx scripts/hands-lab.ts [seeds=40] [bot=greedy]
 * Three worlds, the same seeds and bot: today (hands on, combos off) · the old game (combos on at their old
 * 30%, hands off) · neither. Reports per night: hands by kind (and per 30 posts), 🧠 from hands, total vs target.
 */
import { getBalance } from '../src/game/balance';
import { HAND_IDS } from '../src/game/hands';
import { BOT_MAP } from '../src/game/sim/bots';
import { simulateRun } from '../src/game/sim/core';
import { LOCATION_IDS, seedsFrom } from '../src/game/sim/lab';
import { runBalance } from '../src/game/locations';

const N = Number(process.argv[2] ?? 40);
const bot = BOT_MAP[process.argv[3] ?? 'greedy'];
// every balance a run can use (Normal, each location): changed in place
const all = [getBalance('normal'), ...LOCATION_IDS.map((location) => runBalance({ difficulty: 'normal', location } as never))] as any[];
const b = all[0];
const saved = JSON.parse(JSON.stringify({ hands: b.hands, combo: b.combo }));
const setAll = (fn: (x: any) => void) => all.forEach(fn);
/** hands add nothing: no fixed 🧠, no like bonus (a hand is then worth exactly what its posts paid) */
const handsOff = (x: any) => {
  for (const k of HAND_IDS) x.hands.kinds[k].points = 0;
  x.hands.likeBonus.fill(0);
};
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, x) => a + x, 0) / xs.length : 0);
const pct = (x: number) => `${Math.round(x * 100)}%`;

function world(name: string, set: () => void) {
  setAll((x) => {
    for (const k of HAND_IDS) Object.assign(x.hands.kinds[k], saved.hands.kinds[k]);
    x.hands.likeBonus.splice(0, x.hands.likeBonus.length, ...saved.hands.likeBonus);
    Object.assign(x.combo, saved.combo);
  });
  set();
  const runs = seedsFrom(5000, N).map((s) => simulateRun(s, bot));
  const nights = runs.flatMap((r) => r.nights.filter((n) => !n.skipped));
  const posts = mean(nights.map((n) => n.posts));
  const per30 = (k: string) => mean(nights.map((n) => ((n.hands?.[k as never] ?? 0) * 30) / Math.max(1, n.posts)));
  const handShare = mean(nights.map((n) => (n.total ? (n.handBrains ?? 0) / n.total : 0)));
  const byWeek = [1, 2, 3, 4].map((w) => nights.filter((n) => n.week === w)).filter((x) => x.length);
  console.log(`\n== ${name} (${bot.id ?? 'bot'}, ${N} runs, ${nights.length} nights) ==`);
  console.log(`survived ${mean(runs.map((r) => r.survived)).toFixed(1)} nights · won ${pct(mean(runs.map((r) => (r.won ? 1 : 0))))} · posts/night ${posts.toFixed(1)}`);
  console.log(`total / target: ${mean(nights.map((n) => n.margin)).toFixed(2)}× · by week ${byWeek.map((ns, i) => `w${i + 1} ${mean(ns.map((n) => n.margin)).toFixed(2)}×`).join(' · ')}`);
  console.log(`hands per 30 posts: ${HAND_IDS.map((k) => `${k} ${per30(k).toFixed(2)}`).join(' · ')}`);
  console.log(`🧠 hands add per night ${mean(nights.map((n) => n.handBrains ?? 0)).toFixed(0)} = ${pct(handShare)} of the night · vs target ${mean(nights.map((n) => (n.target ? (n.handBrains ?? 0) / n.target : 0))).toFixed(2)}× target`);
  console.log(`combos hit per night ${mean(nights.map((n) => n.combos)).toFixed(2)}`);
  return { runs, nights };
}

world('now: hands on, combos off', () => {});
world('old: combos on (30%), hands ~0', () => {
  setAll((x) => {
    x.combo.chance = 0.3;
    handsOff(x);
  });
});
world('neither', () => setAll(handsOff));
