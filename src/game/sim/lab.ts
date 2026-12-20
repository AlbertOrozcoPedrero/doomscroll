/**
 * Simulation lab experiments + aggregation. Pure: give it seeds, get numbers.
 * The CLI is scripts/sim-lab.ts; the guard rails are src/game/__tests__/balanceGuard.test.ts.
 */
import { LOCATIONS, LocationId } from '../locations';
import { Difficulty } from '../balance';
import { BOSS_MAP } from '../bosses';
import { BOT_MAP, BOTS } from './bots';
import { Component, COMPONENT_LABEL, COMPONENTS, RunRecord, simulateRun, SimParams } from './core';

export const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
export const LOCATION_IDS: LocationId[] = LOCATIONS.map((l) => l.id);

const q = (xs: number[], p: number) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const i = (s.length - 1) * p;
  const lo = Math.floor(i);
  return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo);
};
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const r2 = (v: number) => Math.round(v * 100) / 100;
const r3 = (v: number) => Math.round(v * 1000) / 1000;

/** 95% Wilson interval of a rate */
export function wilson(k: number, n: number): [number, number] {
  if (!n) return [0, 0];
  const z = 1.96;
  const p = k / n;
  const d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d;
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [r3(Math.max(0, c - h)), r3(Math.min(1, c + h))];
}

export interface NightPoint {
  day: number;
  /** share of runs still alive at the start of the night */
  alive: number;
  /** of those, share that skipped it / lost it */
  skipped: number;
  lost: number;
  /** total / target of the nights played */
  p10: number;
  p50: number;
  p90: number;
  bank: number;
  boss: string | null;
}

export interface Summary {
  n: number;
  winRate: number;
  winCI: [number, number];
  survivedMean: number;
  /** nights survived, median */
  survivedMedian: number;
  deathReasons: Record<string, number>;
  /** day → deaths */
  deathsByDay: Record<number, number>;
  /** boss id → { played, lost } */
  bosses: Record<string, { name: string; played: number; lost: number }>;
  curve: NightPoint[];
  skipRate: number;
  buys: Record<string, number>;
  final: { levels: number };
  /** the pot, per played night (means) */
  play: {
    likePots: number;
    clickbaitPots: number;
    /** share of the night's 🧠 that came from Clickbait cashing out */
    clickbaitShare: number;
    adLost: number;
    /** what the pots Ads broke would have paid, against the night's target */
    adLostVsTarget: number;
    endLostVsTarget: number;
    postsPerPot: number;
    rushPerPot: number;
    likesLeft: number;
    objectsUsed: number;
    friends: number;
    /** how the nights that were lost ended: out of likes / asleep */
    lostBy: Record<string, number>;
  };
}

export function summarize(runs: RunRecord[]): Summary {
  const n = runs.length;
  const wins = runs.filter((r) => r.won).length;
  const deathReasons: Record<string, number> = {};
  const deathsByDay: Record<number, number> = {};
  const bosses: Summary['bosses'] = {};
  const buys: Record<string, number> = {};
  const maxDay = Math.max(0, ...runs.map((r) => r.nights.length ? r.nights[r.nights.length - 1].day : 0));
  for (const r of runs) {
    if (r.diedOn !== null) {
      deathReasons[r.diedReason ?? '?'] = (deathReasons[r.diedReason ?? '?'] ?? 0) + 1;
      deathsByDay[r.diedOn] = (deathsByDay[r.diedOn] ?? 0) + 1;
    }
    for (const x of r.nights)
      if (x.boss && !x.skipped) {
        const b = (bosses[x.boss] ??= { name: BOSS_MAP[x.boss as keyof typeof BOSS_MAP]?.name ?? x.boss, played: 0, lost: 0 });
        b.played++;
        if (!x.passed) b.lost++;
      }
    for (const d of r.decisions) if (d.t.startsWith('shop.')) buys[d.kind ?? d.t] = (buys[d.kind ?? d.t] ?? 0) + 1 / n;
  }
  const curve: NightPoint[] = [];
  for (let day = 1; day <= maxDay; day++) {
    const at = runs.map((r) => r.nights.find((x) => x.day === day)).filter(Boolean) as RunRecord['nights'];
    if (!at.length) break;
    const played = at.filter((x) => !x.skipped);
    curve.push({
      day,
      alive: r3(at.length / n),
      skipped: r3(at.filter((x) => x.skipped).length / at.length),
      lost: r3(played.filter((x) => !x.passed).length / Math.max(1, at.length)),
      p10: r2(q(played.map((x) => x.margin), 0.1)),
      p50: r2(q(played.map((x) => x.margin), 0.5)),
      p90: r2(q(played.map((x) => x.margin), 0.9)),
      bank: Math.round(mean(at.map((x) => x.bank))),
      boss: at[0].boss,
    });
  }
  const nights = runs.flatMap((r) => r.nights);
  for (const k of Object.keys(buys)) buys[k] = r2(buys[k]);
  return {
    n,
    winRate: r3(wins / Math.max(1, n)),
    winCI: wilson(wins, n),
    survivedMean: r2(mean(runs.map((r) => r.survived))),
    survivedMedian: q(runs.map((r) => r.survived), 0.5),
    deathReasons,
    deathsByDay,
    bosses,
    curve,
    skipRate: r3(nights.filter((x) => x.skipped).length / Math.max(1, nights.length)),
    buys,
    final: { levels: r2(mean(runs.map((r) => r.final.levels))) },
    play: playOf(nights.filter((x) => !x.skipped && x.play)),
  };
}

function playOf(nights: RunRecord['nights']): Summary['play'] {
  const ps = nights.map((x) => x.play!);
  const m = (f: (p: NonNullable<RunRecord['nights'][number]['play']>, i: number) => number) => r2(mean(ps.map(f)));
  const pots = ps.reduce((a, p) => a + p.likePots + p.clickbaitPots, 0);
  const brains = ps.reduce((a, p) => a + p.likeBrains + p.clickbaitBrains, 0);
  const lostBy: Record<string, number> = {};
  for (const x of nights) if (!x.passed) lostBy[x.reason] = (lostBy[x.reason] ?? 0) + 1;
  return {
    likePots: m((p) => p.likePots),
    clickbaitPots: m((p) => p.clickbaitPots),
    clickbaitShare: r3(ps.reduce((a, p) => a + p.clickbaitBrains, 0) / Math.max(1, brains)),
    adLost: m((p) => p.adLost),
    adLostVsTarget: m((p, i) => p.adLostBrains / Math.max(1, nights[i].target)),
    endLostVsTarget: m((p, i) => p.endLostBrains / Math.max(1, nights[i].target)),
    postsPerPot: r2(ps.reduce((a, p) => a + p.potPosts, 0) / Math.max(1, pots)),
    rushPerPot: r2(ps.reduce((a, p) => a + p.potRush, 0) / Math.max(1, pots)),
    likesLeft: m((p) => p.likesLeft),
    objectsUsed: m((p) => p.objectsUsed),
    friends: m((p) => p.friends),
    lostBy,
  };
}

export const seedsFrom = (start: number, n: number) => Array.from({ length: n }, (_, i) => start + i * 7919);

export function runMany(bot: string, seeds: number[], p: Partial<SimParams> = {}): RunRecord[] {
  return seeds.map((s) => simulateRun(s, BOT_MAP[bot], p));
}

// ---------- experiments ----------
export interface BotsResult {
  bots: { id: string; label: string; summary: Summary }[];
  /** offer kind:key → { shown, picked } over every bot but random (pick rates, like future telemetry) */
  picks: { key: string; kind: string; shown: number; picked: number; rate: number }[];
}

export function expBots(seeds: number[], p: Partial<SimParams> = {}, onRuns?: (id: string, runs: RunRecord[]) => void): BotsResult {
  const shown = new Map<string, { kind: string; shown: number; picked: number }>();
  const bots = BOTS.map((b) => {
    const runs = runMany(b.id, seeds, p);
    onRuns?.(b.id, runs);
    if (b.id !== 'random')
      for (const r of runs)
        for (const d of r.decisions) {
          if (d.t !== 'pack.pick' && d.t !== 'prize.pick' && d.t !== 'gift.pick') continue;
          for (const o of d.options ?? []) {
            const e = shown.get(o) ?? { kind: o.split(':')[0], shown: 0, picked: 0 };
            e.shown++;
            if (o === d.key) e.picked++;
            shown.set(o, e);
          }
        }
    return { id: b.id, label: b.label, summary: summarize(runs) };
  });
  const picks = [...shown.entries()]
    .filter(([, e]) => e.shown >= 5)
    .map(([key, e]) => ({ key, kind: e.kind, shown: e.shown, picked: e.picked, rate: r3(e.picked / e.shown) }))
    .sort((a, z) => z.rate - a.rate);
  return { bots, picks };
}

export interface MatrixCell {
  difficulty: Difficulty;
  location: LocationId;
  bot: string;
  winRate: number;
  winCI: [number, number];
  survivedMean: number;
  deadliestDay: number | null;
}
export interface MatrixResult {
  cells: MatrixCell[];
  /** per difficulty (all locations pooled), per bot */
  curves: { difficulty: Difficulty; bot: string; curve: NightPoint[]; bosses: Summary['bosses'] }[];
}

export function expMatrix(seeds: number[], bots: string[], base: Partial<SimParams> = {}): MatrixResult {
  const cells: MatrixCell[] = [];
  const curves: MatrixResult['curves'] = [];
  for (const difficulty of DIFFICULTIES)
    for (const bot of bots) {
      const pooled: RunRecord[] = [];
      for (const location of LOCATION_IDS) {
        const runs = runMany(bot, seeds, { ...base, difficulty, location });
        pooled.push(...runs);
        const s = summarize(runs);
        const dd = Object.entries(s.deathsByDay).sort((a, z) => z[1] - a[1])[0];
        cells.push({ difficulty, location, bot, winRate: s.winRate, winCI: s.winCI, survivedMean: s.survivedMean, deadliestDay: dd ? Number(dd[0]) : null });
      }
      const s = summarize(pooled);
      curves.push({ difficulty, bot, curve: s.curve, bosses: s.bosses });
    }
  return { cells, curves };
}

export interface LiftRow {
  component: Component | 'baseline';
  label: string;
  winRate: number;
  winCI: [number, number];
  survivedMean: number;
  /** survivedMean − baseline's: how many nights the component is worth */
  lift: number;
  /** mean total/target over nights 1–7 (played): how much it adds while alive */
  week1Margin: number;
}

export function expLift(seeds: number[], bot: string, base: Partial<SimParams> = {}): LiftRow[] {
  const row = (component: LiftRow['component'], runs: RunRecord[], baseSurv: number): LiftRow => {
    const s = summarize(runs);
    const w1 = runs.flatMap((r) => r.nights.filter((x) => x.day <= 7 && !x.skipped).map((x) => x.margin));
    return { component, label: component === 'baseline' ? 'Everything on' : COMPONENT_LABEL[component], winRate: s.winRate, winCI: s.winCI, survivedMean: s.survivedMean, lift: r2(baseSurv - s.survivedMean), week1Margin: r2(mean(w1)) };
  };
  const baseRuns = runMany(bot, seeds, base);
  const baseSurv = summarize(baseRuns).survivedMean;
  const out = [row('baseline', baseRuns, baseSurv)];
  for (const c of COMPONENTS) out.push(row(c, runMany(bot, seeds, { ...base, off: [...(base.off ?? []), c] }), baseSurv));
  return out;
}

export interface SensitivityRow {
  param: 'minigameWin' | 'eventWin';
  value: number;
  location: LocationId;
  winRate: number;
  survivedMean: number;
}

export function expSensitivity(seeds: number[], bot: string, locations: LocationId[], base: Partial<SimParams> = {}): SensitivityRow[] {
  const out: SensitivityRow[] = [];
  for (const param of ['minigameWin', 'eventWin'] as const)
    for (const value of [0, 0.5, 1])
      for (const location of param === 'eventWin' ? locations : ['bed' as LocationId]) {
        const s = summarize(runMany(bot, seeds, { ...base, location, [param]: value }));
        out.push({ param, value, location, winRate: s.winRate, survivedMean: s.survivedMean });
      }
  return out;
}

