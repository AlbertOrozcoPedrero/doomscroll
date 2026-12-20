/**
 * A post's own Seen (its chips) and Like (its Mult), scored in named stages. Its rarity, filter, hashtag and your
 * friends are not here: they work on the hand it scores in (hands.ts cardSteps).
 *
 *   points     +Points (night buffs, category upgrades, linked +🧠)
 *   mult       the +Mult pool: everything here is summed into one ×(1 + Σ) step (streaks)
 *   xmult      ×Mult (linked combos)
 *   hooks      the location, then tonight's boss (hooks: free-form functions)
 *   retrigger  "counts N×" (hooks that retrigger)
 *   last       ×Mult after everything
 *
 * Every source says what it does as ScoreOps (stage + side + kind); runStages applies them stage by stage,
 * in the order they were given within a stage. Seen and Like are scored separately (a side never reads the other).
 * The golden snapshot (__tests__/scoringGolden.test.ts) pins the exact numbers and steps.
 */
import type { Balance } from './balance';
import type { Hooks, HookState } from './hooks';
import { applyTraced } from './hooks';
import type { Post, Step } from './types';

export const STAGES = ['points', 'mult', 'xmult', 'hooks', 'retrigger', 'last'] as const;
export type Stage = (typeof STAGES)[number];
export type Side = 'seen' | 'like';

export interface ScoreOp {
  stage: Exclude<Stage, 'hooks'>;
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

/** Applies the ops (and the hooks stage) to a post's base Seen / Like, stage by stage. */
export function runStages(
  b: Balance,
  base: { view: number; like: number; viewSteps: Step[]; likeSteps: Step[] },
  ops: ScoreOp[],
  hooks?: { hooks: Hooks[]; post: Post; state: HookState },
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
    if (stage === 'hooks') {
      if (!hooks) continue;
      for (const side of ['seen', 'like'] as const) {
        const t = applyTraced(hooks.hooks, side, val[side], hooks.post, hooks.state);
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

/** Hooks that retrigger: Seen / Like count again after every hook */
export function retriggerOps(hooks: Hooks[], post: Post, s: HookState): ScoreOp[] {
  const out: ScoreOp[] = [];
  for (const h of hooks) {
    const rs = h.seenRepeat ? Math.max(0, Math.round(h.seenRepeat(post, s))) : 0;
    const rl = h.likeRepeat ? Math.max(0, Math.round(h.likeRepeat(post, s))) : 0;
    const who = h.label ?? 'Effect';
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
