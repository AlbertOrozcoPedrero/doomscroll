/**
 * Scoring in named stages: 🧠 = Points × Mult, Balatro style.
 *
 *   points     +Points (Rare, Sharpen / Black & White, night buffs, category upgrades, linked +🧠)
 *   mult       the +Mult pool: everything here is summed into one ×(1 + Σ) step (Trending, Saturate, Sparkle, streaks)
 *   xmult      ×Mult (linked combos, Flash, Spotlight coming up)
 *   friends    the location, friends left → right, then tonight's boss (hooks: free-form functions)
 *   retrigger  "counts N×" (friends that retrigger, #relatable)
 *   last       ×Mult after everything (Viral)
 *
 * Every source says what it does as ScoreOps (stage + side + kind); runStages applies them stage by stage,
 * in the order they were given within a stage. Seen and Like are scored separately (a side never reads the other).
 * The golden snapshot (__tests__/scoringGolden.test.ts) pins the exact numbers and steps.
 */
import type { Balance } from './balance';
import type { FilterDef, SealDef } from './deck';
import type { Hooks, HookState } from './hooks';
import { applyTraced } from './hooks';
import type { Post, Rarity, Step } from './types';

export const STAGES = ['points', 'mult', 'xmult', 'friends', 'retrigger', 'last'] as const;
export type Stage = (typeof STAGES)[number];
export type Side = 'seen' | 'like';

export interface ScoreOp {
  stage: Exclude<Stage, 'friends'>;
  /** which value it changes */
  side: Side | 'both';
  /** add: +value 🧠 · x: ×value · mult: +value into the stage's +Mult pool (stage 'mult' only) */
  kind: 'add' | 'x' | 'mult';
  value: number;
  /** the step's label (for kind 'mult': its part of the pool's label, e.g. "[icon:bolt] Trending") */
  label: string;
  /** part of what the post itself shows (its own Points), not a bonus from elsewhere */
  own?: boolean;
}

export interface Scored {
  view: number;
  like: number;
  viewSteps: Step[];
  likeSteps: Step[];
  /** the post's own Points (before its edition's Mult) */
  ownView: number;
  ownLike: number;
}

const r2 = (m: number) => Math.round(m * 100) / 100;

/** Applies the ops (and the friends stage) to a post's base Seen / Like, stage by stage. */
export function runStages(
  b: Balance,
  base: { view: number; like: number; viewSteps: Step[]; likeSteps: Step[] },
  ops: ScoreOp[],
  friends?: { hooks: Hooks[]; post: Post; state: HookState },
): Scored {
  const val: Record<Side, number> = { seen: base.view, like: base.like };
  const own: Record<Side, number> = { seen: base.view, like: base.like };
  const steps: Record<Side, Step[]> = { seen: [...base.viewSteps], like: [...base.likeSteps] };
  const sides = (s: ScoreOp['side']): Side[] => (s === 'both' ? ['seen', 'like'] : [s]);
  const times = (side: Side, m: number, source: string) => {
    const v = val[side];
    if (v <= 0 || m === 1) return;
    const next = Math.max(b.rewards.minPositive, Math.round(v * m));
    if (next !== v) steps[side].push({ source, delta: next - v, mult: r2(m) });
    val[side] = next;
  };

  for (const stage of STAGES) {
    if (stage === 'friends') {
      if (!friends) continue;
      for (const side of ['seen', 'like'] as const) {
        const t = applyTraced(friends.hooks, side, val[side], friends.post, friends.state);
        val[side] = t.value;
        steps[side].push(...t.steps);
      }
      continue;
    }
    const here = ops.filter((o) => o.stage === stage);
    if (stage === 'mult') {
      // the pool: one ×(1 + Σ) step per side, labelled with its parts
      for (const side of ['seen', 'like'] as const) {
        const parts = here.filter((o) => o.kind === 'mult' && o.value && sides(o.side).includes(side));
        const total = parts.reduce((a, o) => a + o.value, 0);
        if (total > 0) times(side, 1 + total, parts.map((o) => `${o.label} +${o.value}`).join(' · ') + ' Mult');
      }
      continue;
    }
    for (const o of here)
      for (const side of sides(o.side)) {
        if (o.kind === 'add') {
          if (!o.value) continue;
          steps[side].push({ source: o.label, delta: o.value });
          val[side] += o.value;
          if (o.own) own[side] += o.value;
        } else if (o.kind === 'x') times(side, o.value, o.label);
      }
  }
  return { view: val.seen, like: val.like, viewSteps: steps.seen, likeSteps: steps.like, ownView: own.seen, ownLike: own.like };
}

// ——— what each source does, as ops ———

/** Editions: Rare +Points (first) · Trending +Mult (in the pool) · Viral ×Mult (last of all) */
export function editionOps(rarity: Rarity, b: Balance): ScoreOp[] {
  const ed = b.editions;
  if (rarity === 'rare') return [{ stage: 'points', side: 'both', kind: 'add', value: ed.rarePoints, label: '[icon:sparkle] Rare', own: true }];
  if (rarity === 'trending') return [{ stage: 'mult', side: 'both', kind: 'mult', value: ed.trendingMult, label: '[icon:bolt] Trending' }];
  if (rarity === 'viral') return [{ stage: 'last', side: 'both', kind: 'x', value: ed.viralXMult, label: '[icon:flame] Viral' }];
  return [];
}

/** The edition's Mult on the post's own Points (what the post shows on itself) */
export const editionOwnMult = (rarity: Rarity, b: Balance) => (rarity === 'trending' ? 1 + b.editions.trendingMult : rarity === 'viral' ? b.editions.viralXMult : 1);

/** A filter on the post itself: +Points, +Mult (and its luck's +Mult), ×Mult */
export function filterOps(f: FilterDef, label: string, b: Balance, luckMult: number): { points: ScoreOp[]; mult: ScoreOp[]; xmult: ScoreOp[] } {
  const points = f.points?.(b) ?? 0;
  const add = f.addMult?.(b) ?? 0;
  const x = f.xMult?.(b);
  return {
    points: points ? [{ stage: 'points', side: 'both', kind: 'add', value: points, label, own: true }] : [],
    mult: [
      ...(add ? [{ stage: 'mult', side: 'both', kind: 'mult', value: add, label } as ScoreOp] : []),
      ...(luckMult ? [{ stage: 'mult', side: 'both', kind: 'mult', value: luckMult, label } as ScoreOp] : []),
    ],
    xmult: x ? [{ stage: 'xmult', side: 'both', kind: 'x', value: x, label }] : [],
  };
}

/** Filters further down the feed that reach back to this post (Spotlight): one ×step per filter kind */
export const aheadOps = (ahead: Map<string, number>, labelOf: (f: string) => string): ScoreOp[] =>
  [...ahead].map(([f, m]) => ({ stage: 'xmult', side: 'both', kind: 'x', value: m, label: `${labelOf(f)} coming up` }));

/** A seal that retriggers (#relatable: its Seen counts twice) */
export function sealOps(seal: SealDef | undefined, label: string): ScoreOp[] {
  const times = seal?.seenTimes ?? 1;
  return times > 1 ? [{ stage: 'retrigger', side: 'seen', kind: 'x', value: times, label: `${label} (counts ${times}×)` }] : [];
}

/** Friends (and bosses) that retrigger: Seen / Like count again after every friend and boss */
export function retriggerOps(hooks: Hooks[], post: Post, s: HookState): ScoreOp[] {
  const out: ScoreOp[] = [];
  for (const h of hooks) {
    const rs = h.seenRepeat ? Math.max(0, Math.round(h.seenRepeat(post, s))) : 0;
    const rl = h.likeRepeat ? Math.max(0, Math.round(h.likeRepeat(post, s))) : 0;
    const who = h.label ?? 'Friend';
    if (rs) out.push({ stage: 'retrigger', side: 'seen', kind: 'x', value: 1 + rs, label: `${who} (counts ${rs + 1}×)` });
    if (rl) out.push({ stage: 'retrigger', side: 'like', kind: 'x', value: 1 + rl, label: `${who} (counts ${rl + 1}×)` });
  }
  return out;
}

/** Seen / Like streaks: +Mult into the pool, each on its own side */
export function streakOps(seenAdd: number, seenCount: number, likeAdd: number, likeCount: number): ScoreOp[] {
  return [
    ...(seenAdd ? [{ stage: 'mult', side: 'seen', kind: 'mult', value: seenAdd, label: `🔥 Seen streak ×${seenCount}` } as ScoreOp] : []),
    ...(likeAdd ? [{ stage: 'mult', side: 'like', kind: 'mult', value: likeAdd, label: `❤️ Like streak ×${likeCount}` } as ScoreOp] : []),
  ];
}
